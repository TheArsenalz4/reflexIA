/**
 * @module views/critical-incidents/hooks/useSensitiveDataDetector
 *
 * Hook para la detección de datos sensibles en los relatos de incidentes críticos
 * (HU-05 / RF-05 / RNF-01).
 *
 * Responsabilidades:
 * - Revisar en dos capas, solo al apretar el botón (nunca mientras se escribe):
 *   1. Las reglas locales del navegador, sobre todas las respuestas juntas.
 *      Si encuentran algo, se muestra y no se llama al backend.
 *   2. Si no encuentran nada, el backend (`revisar-datos`), que usa la IA para
 *      atrapar nombres sueltos y apodos. Sus hallazgos se marcan en la pregunta
 *      donde están.
 * - Si la IA no revisa (no disponible, texto muy largo o falla de la llamada),
 *   avisar por qué (`reviewNotice`) sin bloquear: el estudiante confirma.
 * - Gestionar los estados de carga (isAnalyzing), error (analysisError) y resultados (detectedWords).
 * - Proteger contra reentrancia (evitar múltiples llamadas simultáneas).
 * - Descartar respuestas obsoletas si se dispara un nuevo análisis o se limpia el estado.
 * - Proveer función de reinicio (clearResults) para cuando el usuario cambie de paso o edite el texto.
 *
 * Reglas aplicadas (AI_GUIDELINES §9):
 * - R5: Lógica y estado encapsulados en el hook; componentes puramente presentacionales.
 * - R9: Manejo explícito de estados de carga, error, vacío y contenido detectado.
 * - R10: Mensajes en español claros y formativos.
 */

import { useState, useCallback, useRef } from 'react';

import type { FlaggedSection, SensitiveSection, SensitiveWord } from '../../../models/sensitiveData';
import { criticalIncidentService } from '../../../services/criticalIncidentService';
import { localSensitiveDataService } from '../../../services/localSensitiveDataService';
import { flagSections, joinSections, placeFindings } from '../../../utils/sensitiveSections';

/**
 * Interfaz pública del hook useSensitiveDataDetector.
 */
export interface UseSensitiveDataDetectorReturn {
  /** Indica si la petición hacia el servicio de detección está en curso. */
  isAnalyzing: boolean;
  /** Mensaje de error legible en español (null si la operación fue exitosa o no ha iniciado). */
  analysisError: string | null;
  /** Lista de palabras sensibles detectadas, normalizadas y ordenadas por startIndex. */
  detectedWords: SensitiveWord[];
  /** Solo las preguntas con datos sensibles, para mostrar esa parte y no todo el texto. */
  flaggedSections: FlaggedSection[];
  /** Texto original exacto que fue analizado en la última ejecución. */
  analyzedText: string | null;
  /** Booleano que indica si ya se completó al menos un intento de análisis en el paso actual. */
  hasAnalyzed: boolean;
  /** Booleano que indica si se detectó al menos una entidad sensible. */
  hasSensitiveData: boolean;
  /** Confirmación explícita de que el estudiante revisó y anonimizó el relato. */
  hasConfirmedAnonymization: boolean;
  /** true si la última revisión incluyó a la IA del backend. */
  reviewedWithAI: boolean;
  /** Por qué la IA no revisó, para mostrarlo sin bloquear (null si revisó). */
  reviewNotice: string | null;
  /** Revisa las respuestas de las preguntas del taller. */
  analyze: (sections: SensitiveSection[]) => Promise<void>;
  /** Confirma que el estudiante revisó el texto después de la verificación local. */
  confirmAnonymization: (confirmed: boolean) => void;
  /** Cancela la verificación local en curso. */
  cancelAnalysis: () => void;
  /** Reinicia el estado del detector a sus valores iniciales. */
  clearResults: () => void;
}

/** Hook que revisa las respuestas del taller y guarda los datos sensibles encontrados (HU-05). */
export function useSensitiveDataDetector(workshopId: string): UseSensitiveDataDetectorReturn {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [detectedWords, setDetectedWords] = useState<SensitiveWord[]>([]);
  const [flaggedSections, setFlaggedSections] = useState<FlaggedSection[]>([]);
  const [analyzedText, setAnalyzedText] = useState<string | null>(null);
  const [hasAnalyzed, setHasAnalyzed] = useState(false);
  const [hasConfirmedAnonymization, setHasConfirmedAnonymization] = useState(false);
  const [reviewedWithAI, setReviewedWithAI] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  // Evita carreras entre peticiones y reentrancia
  const latestRequestRef = useRef(0);
  const isAnalyzingRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  /** Cancela la petición en curso y restablece el estado de carga. */
  const cancelAnalysis = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    latestRequestRef.current += 1;
    isAnalyzingRef.current = false;

    setIsAnalyzing(false);
    setAnalysisError(null);
  }, []);

  /** Borra el resultado del análisis (por ejemplo, cuando el texto cambia). */
  const clearResults = useCallback(() => {
    // Cancela e invalida cualquier petición que pudiera estar en vuelo
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    latestRequestRef.current += 1;
    isAnalyzingRef.current = false;

    setIsAnalyzing(false);
    setAnalysisError(null);
    setDetectedWords([]);
    setFlaggedSections([]);
    setAnalyzedText(null);
    setHasAnalyzed(false);
    setHasConfirmedAnonymization(false);
    setReviewedWithAI(false);
    setReviewNotice(null);
  }, []);

  /**
   * Revisa las respuestas: primero las reglas locales y, si no encuentran
   * nada, el backend con la IA. Los hallazgos se marcan sobre el texto
   * completo que ve el estudiante (todas las preguntas juntas).
   */
  const analyze = useCallback(async (sections: SensitiveSection[]) => {
    setHasConfirmedAnonymization(false);
    // Protección contra llamadas concurrentes mientras un análisis ya está en curso
    if (isAnalyzingRef.current) {
      return;
    }

    const joined = joinSections(sections);
    const text = joined.text;
    if (!sections.some((section) => section.text.trim())) {
      setAnalysisError('Por favor ingresa un texto antes de solicitar la detección de datos sensibles.');
      setDetectedWords([]);
      setAnalyzedText(text);
      setHasAnalyzed(true);
      return;
    }

    const requestId = ++latestRequestRef.current;
    isAnalyzingRef.current = true;
    setIsAnalyzing(true);
    setAnalysisError(null);

    const controller = new AbortController();
    abortControllerRef.current = controller;
    // true si se inició otra revisión o se canceló mientras esta esperaba.
    const isStale = () => requestId !== latestRequestRef.current || controller.signal.aborted;

    try {
      // 1. Reglas locales: si encuentran algo, el estudiante corrige primero.
      const local = await localSensitiveDataService.detectSensitiveData(text, controller.signal);
      if (isStale()) return;

      let words = local.detectedWords;
      let notice: string | null = null;
      let withAI = false;
      if (!local.hasSensitiveData) {
        // 2. Backend con la IA. No falla: si la IA no revisa, trae el aviso.
        const review = await criticalIncidentService.reviewSensitiveData(workshopId, sections);
        if (isStale()) return;

        words = placeFindings(review.findings, sections, joined);
        notice = review.status === 'rules-only' ? review.message : null;
        withAI = review.status !== 'rules-only';
      }

      setDetectedWords(words);
      setFlaggedSections(flagSections(words, sections, joined));
      setAnalyzedText(text);
      setAnalysisError(null);
      setReviewNotice(notice);
      setReviewedWithAI(withAI);
      setHasAnalyzed(true);
    } catch (err: unknown) {
      if (isStale()) {
        return;
      }

      if ((err as Error)?.name === 'AbortError') {
        return;
      }

      const errorMessage =
        err instanceof Error
          ? err.message
          : 'Ocurrió un error inesperado al analizar el texto. Por favor, intenta nuevamente.';

      setAnalysisError(errorMessage);
      setDetectedWords([]);
      setFlaggedSections([]);
      setAnalyzedText(text);
      setHasAnalyzed(true);
    } finally {
      if (requestId === latestRequestRef.current) {
        isAnalyzingRef.current = false;
        setIsAnalyzing(false);
        abortControllerRef.current = null;
      }
    }
  }, [workshopId]);

  const hasSensitiveData = detectedWords.length > 0;
  const confirmAnonymization = useCallback((confirmed: boolean) => {
    if (!confirmed) {
      setHasConfirmedAnonymization(false);
    } else if (hasAnalyzed && !hasSensitiveData) {
      setHasConfirmedAnonymization(true);
    }
  }, [hasAnalyzed, hasSensitiveData]);

  return {
    isAnalyzing,
    analysisError,
    detectedWords,
    flaggedSections,
    analyzedText,
    hasAnalyzed,
    hasSensitiveData,
    hasConfirmedAnonymization,
    reviewedWithAI,
    reviewNotice,
    analyze,
    confirmAnonymization,
    cancelAnalysis,
    clearResults,
  };
}
