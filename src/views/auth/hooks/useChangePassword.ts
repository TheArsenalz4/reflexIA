/**
 * @module views/auth/hooks/useChangePassword
 *
 * Lógica para cambiar la contraseña con la sesión iniciada (HU-08). La usan
 * los tres roles.
 *
 * El servicio guarda el token nuevo que entrega el servidor, así esta sesión
 * sigue abierta; las sesiones en otros equipos se cierran.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

import { changePassword } from '../../../services/passwordService'
import {
  checkNewPassword,
  localError,
  toFormError,
  type PasswordFormError,
  type PasswordFormStatus,
} from './passwordForm'

/** Mensaje si falta la contraseña actual. */
export const EMPTY_CURRENT_PASSWORD_MESSAGE = 'Escribe tu contraseña actual.'

/** Estado y acciones expuestos por el hook. */
export interface UseChangePasswordReturn {
  status: PasswordFormStatus
  /** Error para mostrar (null si no hay). */
  error: PasswordFormError | null
  /** Mensaje del servidor cuando la contraseña cambió. */
  successMessage: string | null
  /** Envía la contraseña actual, la nueva y su confirmación. Devuelve true si cambió. */
  submit: (currentPassword: string, newPassword: string, confirmation: string) => Promise<boolean>
  /** Vuelve al estado inicial (por ejemplo, al cerrar el formulario). */
  reset: () => void
}

/** Hook del formulario para cambiar la contraseña. */
export function useChangePassword(): UseChangePasswordReturn {
  const [status, setStatus] = useState<PasswordFormStatus>('idle')
  const [error, setError] = useState<PasswordFormError | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Evita actualizar el estado si el formulario se cerró antes de la respuesta.
  const isMounted = useRef(true)
  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])

  const submit = useCallback(
    async (currentPassword: string, newPassword: string, confirmation: string) => {
      if (status === 'submitting') return false

      const problem =
        currentPassword === ''
          ? localError(EMPTY_CURRENT_PASSWORD_MESSAGE)
          : checkNewPassword(newPassword, confirmation)
      if (problem) {
        setError(problem)
        setStatus('error')
        return false
      }

      setStatus('submitting')
      setError(null)
      setSuccessMessage(null)
      try {
        const message = await changePassword(currentPassword, newPassword)
        if (!isMounted.current) return true
        setSuccessMessage(message)
        setStatus('success')
        return true
      } catch (err) {
        if (!isMounted.current) return false
        setError(toFormError(err))
        setStatus('error')
        return false
      }
    },
    [status],
  )

  const reset = useCallback(() => {
    setStatus('idle')
    setError(null)
    setSuccessMessage(null)
  }, [])

  return { status, error, successMessage, submit, reset }
}
