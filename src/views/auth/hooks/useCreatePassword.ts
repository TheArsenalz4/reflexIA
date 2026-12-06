/**
 * @module views/auth/hooks/useCreatePassword
 *
 * Lógica de la página pública `/crear-contrasena` (HU-08).
 *
 * La persona llega desde el enlace del correo (invitación o recuperación,
 * que usan el mismo), con `uid` y `token` en la dirección. La vista los lee
 * de la URL y se los pasa a este hook.
 *
 * Crear la contraseña no inicia sesión: después hay que entrar con el correo
 * y la contraseña nueva.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

import { createPassword, PASSWORD_INVALID_LINK_MESSAGE } from '../../../services/passwordService'
import {
  checkNewPassword,
  toFormError,
  type PasswordFormError,
  type PasswordFormStatus,
} from './passwordForm'

/** Estado y acciones expuestos por el hook. */
export interface UseCreatePasswordReturn {
  status: PasswordFormStatus
  /** Error para mostrar (null si no hay). */
  error: PasswordFormError | null
  /** Mensaje del servidor cuando la contraseña quedó guardada. */
  successMessage: string | null
  /**
   * El enlace no sirve (le falta una parte, ya se usó o venció). La vista
   * ofrece "¿Olvidaste tu contraseña?" para pedir uno nuevo.
   */
  isLinkInvalid: boolean
  /** Envía la contraseña y su confirmación. */
  submit: (password: string, confirmation: string) => Promise<void>
}

/**
 * Hook de la página para crear la contraseña.
 *
 * @param uid - Parámetro `uid` del enlace (null si no venía).
 * @param token - Parámetro `token` del enlace (null si no venía).
 */
export function useCreatePassword(uid: string | null, token: string | null): UseCreatePasswordReturn {
  // Un enlace al que le falta una parte se marca inválido desde el inicio.
  const hasLink = Boolean(uid?.trim() && token?.trim())
  const [status, setStatus] = useState<PasswordFormStatus>(hasLink ? 'idle' : 'error')
  const [error, setError] = useState<PasswordFormError | null>(
    hasLink ? null : { code: 'invalid-link', message: PASSWORD_INVALID_LINK_MESSAGE, reasons: [] },
  )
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
    async (password: string, confirmation: string) => {
      // Con un enlace inválido, o ya enviado o en curso, no hay nada que hacer.
      const linkFailed = !hasLink || error?.code === 'invalid-link'
      if (linkFailed || status === 'submitting' || status === 'success') return

      const problem = checkNewPassword(password, confirmation)
      if (problem) {
        setError(problem)
        setStatus('error')
        return
      }

      setStatus('submitting')
      setError(null)
      try {
        const message = await createPassword(uid ?? '', token ?? '', password)
        if (!isMounted.current) return
        setSuccessMessage(message)
        setStatus('success')
      } catch (err) {
        if (!isMounted.current) return
        setError(toFormError(err))
        setStatus('error')
      }
    },
    [hasLink, error, status, uid, token],
  )

  return {
    status,
    error,
    successMessage,
    isLinkInvalid: error?.code === 'invalid-link',
    submit,
  }
}
