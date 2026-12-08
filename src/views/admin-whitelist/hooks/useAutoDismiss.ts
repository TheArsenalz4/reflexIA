/**
 * @module views/admin-whitelist/hooks/useAutoDismiss
 *
 * Temporizador del toast de la whitelist (`ActionNotice`): oculta el aviso
 * después de `NOTICE_DURATION_MS`, salvo mientras está en pausa (cursor o
 * foco sobre el aviso, para alcanzar a leerlo). Al salir de la pausa, el
 * tiempo vuelve a empezar.
 */

import { useCallback, useEffect, useState } from 'react'

/** Tiempo que un aviso de éxito permanece visible. */
export const NOTICE_DURATION_MS = 6000

/** Acciones para pausar y reanudar el temporizador. */
export interface UseAutoDismissReturn {
  pause: () => void
  resume: () => void
}

/**
 * Oculta un aviso a los pocos segundos.
 *
 * @param noticeId - Id del aviso visible (null si no hay). Cada aviso nuevo reinicia el tiempo.
 * @param enabled - false lo deja visible hasta que se cierre a mano (por ejemplo, un error).
 * @param onDismiss - Se llama para ocultarlo.
 */
export function useAutoDismiss(
  noticeId: number | null,
  enabled: boolean,
  onDismiss: () => void,
): UseAutoDismissReturn {
  // Id del aviso en pausa. Va ligada a cada aviso: si el cursor quedó encima
  // de uno que se cerró, el siguiente no empieza en pausa.
  const [pausedId, setPausedId] = useState<number | null>(null)
  const isPaused = noticeId !== null && pausedId === noticeId

  // Mientras hay un aviso que se oculta solo y no está en pausa, corre el tiempo.
  // La limpieza cancela el temporizador si llega otro aviso, se pausa o se cierra.
  useEffect(() => {
    if (noticeId === null || !enabled || isPaused) return
    const timer = setTimeout(onDismiss, NOTICE_DURATION_MS)
    return () => clearTimeout(timer)
  }, [noticeId, enabled, isPaused, onDismiss])

  const pause = useCallback(() => setPausedId(noticeId), [noticeId])
  const resume = useCallback(() => setPausedId(null), [])

  return { pause, resume }
}
