/**
 * @module views/critical-incidents/hooks/useTheoryReferences
 *
 * Marco teórico y lecturas del taller abierto, para el panel lateral
 * `TheoryReferenceSidebar` (HU-03 / RF-03).
 *
 * Mantiene los estados de carga, error y vacío del panel (R9). Si el
 * taller cambia mientras se está cargando, se ignora la respuesta anterior.
 *
 * Regla R4 (AI_GUIDELINES §9): lee los datos a través del servicio.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import type { WorkshopTheory } from '../../../models/criticalIncident';
import { criticalIncidentService } from '../../../services/criticalIncidentService';

export interface UseTheoryReferencesReturn {
  /** Marco teórico del taller (null mientras no se carga). */
  theory: WorkshopTheory | null;
  /** Si se está cargando. */
  isLoading: boolean;
  /** Mensaje de error (null si no hay error). */
  error: string | null;
  /** Vuelve a cargar el marco teórico. */
  retry: () => Promise<void>;
}

/**
 * Hook con el marco teórico del taller.
 * @param workshopId - Taller abierto; al cambiar, se carga su marco teórico.
 */
export function useTheoryReferences(workshopId: string): UseTheoryReferencesReturn {
  const [theory, setTheory] = useState<WorkshopTheory | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Identifica la consulta más reciente; las anteriores se ignoran.
  const latestRequestRef = useRef(0);

  /** Pide al servicio el marco teórico del taller. */
  const load = useCallback(async () => {
    const requestId = ++latestRequestRef.current;

    try {
      setIsLoading(true);
      setError(null);

      const result = await criticalIncidentService.getTheory(workshopId);
      if (requestId !== latestRequestRef.current) return;

      setTheory(result);
    } catch {
      if (requestId !== latestRequestRef.current) return;

      setTheory(null);
      setError('No se pudo cargar el marco teórico de este taller. Intenta nuevamente.');
    } finally {
      if (requestId === latestRequestRef.current) setIsLoading(false);
    }
  }, [workshopId]);

  // "load" depende del taller: cada vez que cambia, este efecto vuelve a cargar.
  useEffect(() => {
    load();
  }, [load]);

  return { theory, isLoading, error, retry: load };
}
