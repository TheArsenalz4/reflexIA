/**
 * Tipos para la verificación local de datos sensibles en relatos (HU-05).
 */

export type SensitiveCategory =
  | 'student_name'
  | 'teacher_name'
  | 'school_name'
  | 'other_pii';

export const SENSITIVE_CATEGORY_LABELS: Record<SensitiveCategory, string> = {
  student_name: 'Nombre de alumno',
  teacher_name: 'Nombre de docente',
  school_name: 'Nombre de establecimiento',
  other_pii: 'Otro dato personal',
};

export interface SensitiveWord {
  word: string;
  startIndex: number;
  endIndex: number;
  category: SensitiveCategory;
}

export interface SensitiveDataDetection {
  originalText: string;
  detectedWords: SensitiveWord[];
  hasSensitiveData: boolean;
}

// ─────────────────────────────────────────────
// Revisión con IA en el backend (HU-05)
// ─────────────────────────────────────────────

/** Una pregunta del taller a revisar: su clave, el título que ve el estudiante y su texto. */
export interface SensitiveSection {
  /** Clave de la pregunta: un campo del relato (`description`) o `guiding-N`. */
  key: string;
  title: string;
  text: string;
}

/**
 * Cómo terminó la revisión del backend:
 * - `rules`: sus reglas encontraron algo y no se llamó a la IA.
 * - `complete`: revisaron las reglas y la IA.
 * - `rules-only`: la IA no revisó (no estaba disponible, el texto era muy
 *   largo o la llamada falló). Solo cuentan las reglas y se avisa por qué.
 */
export type SensitiveReviewStatus = 'rules' | 'complete' | 'rules-only';

/** Un dato sensible que encontró el backend, dentro del texto de su pregunta. */
export interface SensitiveFinding {
  /** Clave de la pregunta donde está. */
  key: string;
  /** El fragmento encontrado. */
  word: string;
  /** Posición del fragmento dentro del texto de esa pregunta. */
  startIndex: number;
  endIndex: number;
  category: SensitiveCategory;
  /** Quién lo encontró. */
  source: 'rules' | 'ai';
}

/** Resultado de la revisión del backend. */
export interface SensitiveReviewResult {
  status: SensitiveReviewStatus;
  findings: SensitiveFinding[];
  /** Aviso para el estudiante (por qué la IA no revisó), o null. */
  message: string | null;
}

/** Una pregunta donde se encontraron datos sensibles, para mostrar solo esa parte. */
export interface FlaggedSection {
  key: string;
  title: string;
  /** La respuesta de esa pregunta. */
  text: string;
  /** Los datos encontrados, con su posición dentro de `text`. */
  words: SensitiveWord[];
}
