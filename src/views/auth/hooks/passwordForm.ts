/**
 * @module views/auth/hooks/passwordForm
 *
 * Piezas comunes de los formularios de contraseña (crear, recuperar y
 * cambiar): el estado del envío, la revisión local de la contraseña nueva y
 * la traducción de los errores del servicio.
 *
 * Las reglas de la contraseña (largo, muy común, etc.) las revisa el
 * servidor; aquí solo se revisa lo que no necesita la API.
 */

import { PASSWORD_UNAVAILABLE_MESSAGE, PasswordError } from '../../../services/passwordService'

/**
 * Estado del envío:
 * - `idle`: aún no se envía (o se corrigió algo después de un error).
 * - `submitting`: esperando la respuesta del servidor.
 * - `success`: el servidor aceptó; `message` trae su mensaje.
 * - `error`: algo falló; `message` explica qué y cómo corregirlo.
 */
export type PasswordFormStatus = 'idle' | 'submitting' | 'success' | 'error'

/** Error para mostrar en el formulario. */
export interface PasswordFormError {
  /** Código del servicio, o `local` si se detectó antes de llamar a la API. */
  code: PasswordError['code'] | 'local'
  message: string
  /** Motivos por los que el servidor rechazó la contraseña nueva (lista para la vista). */
  reasons: string[]
}

/** Reglas que revisa el servidor, para mostrarlas antes de escribir la contraseña nueva. */
export const PASSWORD_RULES =
  'Usa al menos 8 caracteres. No puede ser una contraseña muy común, solo números ni parecida a tu correo.'

/** Mensaje si la contraseña nueva está vacía. */
export const EMPTY_PASSWORD_MESSAGE = 'Escribe tu contraseña nueva.'

/** Mensaje si la confirmación no coincide. */
export const PASSWORD_MISMATCH_MESSAGE =
  'Las contraseñas no coinciden. Escribe la misma contraseña en ambos campos.'

/**
 * Revisa la contraseña nueva antes de enviarla.
 *
 * No se recorta: un espacio al inicio o al final es parte de la contraseña,
 * pero una contraseña hecha solo de espacios se considera vacía.
 *
 * @returns El error para mostrar, o null si se puede enviar.
 */
export function checkNewPassword(password: string, confirmation: string): PasswordFormError | null {
  if (password.trim() === '') return localError(EMPTY_PASSWORD_MESSAGE)
  if (password !== confirmation) return localError(PASSWORD_MISMATCH_MESSAGE)
  return null
}

/** Error detectado en el navegador, sin llamar a la API. */
export function localError(message: string): PasswordFormError {
  return { code: 'local', message, reasons: [] }
}

/** Convierte cualquier error del servicio en uno para mostrar. */
export function toFormError(error: unknown): PasswordFormError {
  if (error instanceof PasswordError) {
    return { code: error.code, message: error.message, reasons: error.reasons }
  }
  return { code: 'unavailable', message: PASSWORD_UNAVAILABLE_MESSAGE, reasons: [] }
}
