/**
 * @module views/auth/hooks/useRecoverPassword
 *
 * Lógica de la página pública `/recuperar-contrasena` (HU-08), enlazada
 * desde el inicio de sesión.
 *
 * El servidor responde siempre el mismo mensaje, exista o no el correo, para
 * no revelar quién está autorizado: la vista lo muestra tal cual.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

import { requestPasswordReset } from '../../../services/passwordService'
import { toFormError, type PasswordFormError, type PasswordFormStatus } from './passwordForm'

/** Estado y acciones expuestos por el hook. */
export interface UseRecoverPasswordReturn {
  status: PasswordFormStatus
  /** Error para mostrar (null si no hay). */
  error: PasswordFormError | null
  /** Mensaje del servidor tras pedir el enlace. */
  successMessage: string | null
  /** Pide el enlace para el correo indicado. */
  submit: (email: string) => Promise<void>
}

/** Hook de la página para recuperar la contraseña. */
export function useRecoverPassword(): UseRecoverPasswordReturn {
  const [status, setStatus] = useState<PasswordFormStatus>('idle')
  const [error, setError] = useState<PasswordFormError | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Evita actualizar el estado si la persona salió de la página antes de la respuesta.
  const isMounted = useRef(true)
  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])

  const submit = useCallback(
    async (email: string) => {
      if (status === 'submitting') return

      setStatus('submitting')
      setError(null)
      setSuccessMessage(null)
      try {
        const message = await requestPasswordReset(email)
        if (!isMounted.current) return
        setSuccessMessage(message)
        setStatus('success')
      } catch (err) {
        if (!isMounted.current) return
        setError(toFormError(err))
        setStatus('error')
      }
    },
    [status],
  )

  return { status, error, successMessage, submit }
}
