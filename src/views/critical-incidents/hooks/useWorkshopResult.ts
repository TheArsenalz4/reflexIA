/**
 * @module views/critical-incidents/hooks/useWorkshopResult
 *
 * Nota y retroalimentación que el docente validó para un taller (HU-02).
 * Devuelve `result` en null mientras el taller no tenga nota.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

import type { WorkshopResult } from '../../../models/criticalIncident'
import { criticalIncidentService } from '../../../services/criticalIncidentService'

export interface UseWorkshopResultReturn {
  result: WorkshopResult | null
  /** Mensaje si la consulta falló (null si todo va bien). */
  error: string | null
  retry: () => Promise<void>
}

export function useWorkshopResult(workshopId: string | null): UseWorkshopResultReturn {
  const [result, setResult] = useState<WorkshopResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Identifica la consulta más reciente; las anteriores se ignoran.
  const latestRequestRef = useRef(0)

  const load = useCallback(async () => {
    const requestId = ++latestRequestRef.current
    setResult(null)
    setError(null)
    if (!workshopId) return

    try {
      const loaded = await criticalIncidentService.getResult(workshopId)
      if (requestId === latestRequestRef.current) setResult(loaded)
    } catch {
      if (requestId === latestRequestRef.current) {
        setError('No se pudo consultar si este taller ya tiene nota.')
      }
    }
  }, [workshopId])

  useEffect(() => {
    void load()
  }, [load])

  return { result, error, retry: load }
}
