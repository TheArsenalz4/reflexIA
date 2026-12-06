/**
 * @module hooks/useNameForm
 *
 * Lógica del formulario para guardar o corregir el nombre de la persona con
 * sesión. Lo usan el modal de bienvenida (obligatorio la primera vez, en los
 * tres roles) y la página "Mi cuenta".
 *
 * Guarda a través de `updateName` del `AuthContext`, así el nombre nuevo se
 * ve de inmediato en toda la app.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

import { NAME_UNAVAILABLE_MESSAGE, UserNameError } from '../services/authService'
import { useAuth } from './useAuth'

/**
 * Estado del envío:
 * - `idle`: aún no se envía (o se editó después de guardar).
 * - `submitting`: esperando la respuesta del servidor.
 * - `success`: el nombre quedó guardado.
 * - `error`: no se guardó; `error` explica por qué.
 */
export type NameFormStatus = 'idle' | 'submitting' | 'success' | 'error'

/** Estado y acciones expuestos por el hook. */
export interface UseNameFormReturn {
  status: NameFormStatus
  /** Mensaje de error para mostrar (null si no hay). */
  error: string | null
  /** Guarda el nombre. Devuelve true si quedó guardado. */
  submit: (name: string) => Promise<boolean>
  /** Vuelve al estado inicial (por ejemplo, al editar después de guardar). */
  reset: () => void
}

/** Hook del formulario del nombre. */
export function useNameForm(): UseNameFormReturn {
  const { updateName } = useAuth()
  const [status, setStatus] = useState<NameFormStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  // Evita actualizar el estado si el formulario desapareció antes de la respuesta
  // (el modal se cierra solo apenas la sesión tiene nombre).
  const isMounted = useRef(true)
  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])

  const submit = useCallback(
    async (name: string) => {
      if (status === 'submitting') return false

      setStatus('submitting')
      setError(null)
      try {
        await updateName(name)
        if (isMounted.current) setStatus('success')
        return true
      } catch (err) {
        if (!isMounted.current) return false
        setError(err instanceof UserNameError ? err.message : NAME_UNAVAILABLE_MESSAGE)
        setStatus('error')
        return false
      }
    },
    [status, updateName],
  )

  const reset = useCallback(() => {
    setStatus('idle')
    setError(null)
  }, [])

  return { status, error, submit, reset }
}
