/**
 * @module services/passwordService
 *
 * Capa de servicio de las contraseñas por correo (HU-08), contra la API de
 * Django. Detalle del backend en `docs/correo-brevo.md` del repo
 * `reflexIA_BackEnd`.
 *
 * - **Crear contraseña** (`POST /auth/crear-contrasena/`): con el `uid` y el
 *   `token` del enlace que llega por correo. Sirve para la invitación y para
 *   la recuperación, porque ambas usan el mismo enlace.
 * - **Recuperar contraseña** (`POST /auth/recuperar/`): pide que se envíe ese
 *   enlace. El servidor responde siempre lo mismo, exista o no el correo.
 * - **Cambiar contraseña** (`POST /auth/cambiar-contrasena/`): con la sesión
 *   iniciada. El servidor entrega un token nuevo y anula el anterior.
 *
 * Los errores se lanzan como `PasswordError`, con un código y un mensaje en
 * español listo para mostrar (casi siempre, el que envía el servidor).
 */

import { validateInstitutionalEmail } from '../utils/institutionalEmail'
import { ApiError, apiRequest } from './apiClient'
import { setToken } from './session'

/**
 * Código de un error de contraseña:
 * - `invalid-link`: el enlace no es válido, ya se usó o venció.
 * - `invalid-password`: la contraseña nueva no cumple las reglas del servidor
 *   (largo mínimo, muy común, solo números o parecida al correo).
 * - `wrong-current-password`: al cambiarla, la contraseña actual no es correcta.
 * - `invalid-email`: el correo no tiene formato válido o no es @ucen.cl.
 * - `too-many-requests`: se pidieron demasiados enlaces de recuperación.
 * - `unavailable`: sin conexión o un error inesperado del servidor.
 */
export type PasswordErrorCode =
  | 'invalid-link'
  | 'invalid-password'
  | 'wrong-current-password'
  | 'invalid-email'
  | 'too-many-requests'
  | 'unavailable'

/** Mensaje cuando no se pudo hablar con el servidor o falló sin explicar por qué. */
export const PASSWORD_UNAVAILABLE_MESSAGE =
  'No se pudo completar la solicitud. Verifica tu conexión e intenta nuevamente.'

/** Mensaje para un correo que no es institucional (se revisa antes de llamar a la API). */
export const PASSWORD_INVALID_EMAIL_MESSAGE =
  'Escribe tu correo institucional, por ejemplo usuario@ucen.cl.'

/** Mensaje para un enlace incompleto, por si el servidor no envía el suyo. */
export const PASSWORD_INVALID_LINK_MESSAGE =
  'El enlace no es válido, ya se usó o venció. Pide uno nuevo con "¿Olvidaste tu contraseña?".'

/**
 * Error de contraseña.
 *
 * `message` se puede mostrar tal cual. `reasons` trae cada motivo por el que
 * el servidor rechazó la contraseña nueva (solo en `invalid-password`).
 */
export class PasswordError extends Error {
  constructor(
    readonly code: PasswordErrorCode,
    message: string,
    readonly reasons: string[] = [],
  ) {
    super(message)
    this.name = 'PasswordError'
  }
}

/** Respuesta de `POST /auth/cambiar-contrasena/`. */
interface ChangePasswordResponse {
  mensaje: string
  token: string
  /** Fecha y hora en que vence el token nuevo (ISO 8601). */
  vence: string
}

/** Convierte un error que no es de la API (o uno inesperado) en `unavailable`. */
function unavailable(): PasswordError {
  return new PasswordError('unavailable', PASSWORD_UNAVAILABLE_MESSAGE)
}

/**
 * Si el servidor rechazó la contraseña nueva, devuelve el error con sus
 * motivos. `field` es el nombre del campo en la API (`password` o
 * `password_nueva`).
 */
function rejectedPassword(error: ApiError, field: string): PasswordError | null {
  const reasons = error.fields[field]
  if (error.status !== 400 || !reasons?.length) return null
  return new PasswordError('invalid-password', reasons.join(' '), reasons)
}

/**
 * Guarda la contraseña con los datos del enlace del correo. No inicia
 * sesión: después hay que entrar con el correo y la contraseña nueva.
 *
 * @param uid - Parámetro `uid` del enlace.
 * @param token - Parámetro `token` del enlace.
 * @param password - Contraseña nueva. No se recorta: un espacio es parte de ella.
 * @returns El mensaje de éxito del servidor.
 * @throws {PasswordError} `invalid-link`, `invalid-password` o `unavailable`.
 */
export async function createPassword(uid: string, token: string, password: string): Promise<string> {
  // Un enlace al que le falta una parte nunca va a servir: no se llama a la API.
  if (!uid.trim() || !token.trim()) {
    throw new PasswordError('invalid-link', PASSWORD_INVALID_LINK_MESSAGE)
  }

  try {
    const { mensaje } = await apiRequest<{ mensaje: string }>('/auth/crear-contrasena/', {
      method: 'POST',
      body: { uid, token, password },
      auth: false,
    })
    return mensaje
  } catch (error) {
    if (!(error instanceof ApiError)) throw unavailable()

    const rejected = rejectedPassword(error, 'password')
    if (rejected) throw rejected
    if (error.code === 'enlace_invalido') {
      throw new PasswordError('invalid-link', error.message)
    }
    // Otro 400 (por ejemplo, falta el uid o el token): el enlace está incompleto.
    if (error.status === 400) {
      throw new PasswordError('invalid-link', PASSWORD_INVALID_LINK_MESSAGE)
    }
    throw unavailable()
  }
}

/**
 * Pide que se envíe al correo el enlace para crear una nueva contraseña.
 *
 * El servidor responde siempre el mismo mensaje, exista o no el correo, para
 * no revelar quién está autorizado. La vista debe mostrarlo tal cual.
 *
 * @param email - Correo institucional (@ucen.cl).
 * @returns El mensaje del servidor.
 * @throws {PasswordError} `invalid-email`, `too-many-requests` o `unavailable`.
 */
export async function requestPasswordReset(email: string): Promise<string> {
  // Igual que en el login: un correo que no es @ucen.cl no se envía.
  if (validateInstitutionalEmail(email) !== 'valid') {
    throw new PasswordError('invalid-email', PASSWORD_INVALID_EMAIL_MESSAGE)
  }

  try {
    const { mensaje } = await apiRequest<{ mensaje: string }>('/auth/recuperar/', {
      method: 'POST',
      body: { correo: email.trim().toLowerCase() },
      auth: false,
    })
    return mensaje
  } catch (error) {
    if (!(error instanceof ApiError)) throw unavailable()

    // 429: el mensaje dice cuántos minutos esperar.
    if (error.status === 429) {
      throw new PasswordError('too-many-requests', error.message)
    }
    if (error.status === 400 && error.fields.correo?.length) {
      throw new PasswordError('invalid-email', PASSWORD_INVALID_EMAIL_MESSAGE)
    }
    throw unavailable()
  }
}

/**
 * Cambia la contraseña de la sesión iniciada.
 *
 * El servidor cierra las otras sesiones de la cuenta y entrega un token
 * nuevo: se guarda de inmediato para que esta sesión siga abierta. La fecha
 * de vencimiento (`vence`) no se guarda, igual que en el login: cuando el
 * token vence, la API responde `sesion_vencida`.
 *
 * @param currentPassword - Contraseña actual.
 * @param newPassword - Contraseña nueva. No se recorta.
 * @returns El mensaje de éxito del servidor.
 * @throws {PasswordError} `wrong-current-password`, `invalid-password` o `unavailable`.
 */
export async function changePassword(currentPassword: string, newPassword: string): Promise<string> {
  let response: ChangePasswordResponse
  try {
    response = await apiRequest<ChangePasswordResponse>('/auth/cambiar-contrasena/', {
      method: 'POST',
      body: { password_actual: currentPassword, password_nueva: newPassword },
    })
  } catch (error) {
    if (!(error instanceof ApiError)) throw unavailable()

    const wrongCurrent = error.status === 400 ? error.fields.password_actual?.[0] : undefined
    if (wrongCurrent) throw new PasswordError('wrong-current-password', wrongCurrent)

    const rejected = rejectedPassword(error, 'password_nueva')
    if (rejected) throw rejected
    throw unavailable()
  }

  // El token anterior ya no sirve: esta sesión sigue con el nuevo.
  setToken(response.token)
  return response.mensaje
}
