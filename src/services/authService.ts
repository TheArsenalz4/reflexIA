/**
 * @module services/authService
 *
 * Capa de servicio de la autenticación (HU-08 / RF-08) contra la API de Django.
 *
 * Iniciar sesión tiene dos pasos, y ambos deben cumplirse (RNF-02):
 *   1. `POST /auth/token/` confirma el correo y la contraseña y entrega un token.
 *   2. `GET /auth/yo/` confirma que el correo está activo en la whitelist y
 *      entrega su rol (`student`, `teacher` o `admin`).
 * Si el paso 2 falla, se borra el token: nadie queda conectado sin estar en
 * la whitelist.
 *
 * Además, cada persona guarda o corrige su nombre con `PATCH /auth/yo/`
 * (`updateUserName`). La primera vez que entra sin nombre, la app se lo pide.
 *
 * Los errores se lanzan como `StudentAuthError` con un código corto; la vista
 * de login traduce ese código a un mensaje en español.
 */

import type { WhitelistRole } from '../models/whitelist'
import { validateInstitutionalEmail } from '../utils/institutionalEmail'
import { ApiError, apiRequest } from './apiClient'
import {
  clearSession,
  getCurrentUser,
  getToken,
  setCurrentUser,
  setToken,
  type SessionUser,
} from './session'

/**
 * Código de un error de autenticación:
 * - `invalid-email`: el correo no es institucional (@ucen.cl).
 * - `invalid-credentials`: correo o contraseña incorrectos.
 * - `locked`: demasiadas contraseñas incorrectas; la cuenta está bloqueada
 *   unos minutos (B-4).
 * - `unauthorized`: la cuenta existe, pero no está activa en la whitelist.
 * - `unavailable`: el servidor no responde o respondió con un error inesperado.
 */
export type StudentAuthErrorCode =
  | 'invalid-email'
  | 'invalid-credentials'
  | 'locked'
  | 'unauthorized'
  | 'unavailable'

/**
 * Error de autenticación con un código que indica qué pasó.
 *
 * `detail` trae el mensaje del servidor cuando sirve mostrarlo tal cual: en
 * `invalid-credentials`, cuántos intentos quedan; en `locked`, cuántos
 * minutos faltan.
 */
export class StudentAuthError extends Error {
  constructor(
    readonly code: StudentAuthErrorCode,
    readonly detail?: string,
  ) {
    super(code)
    this.name = 'StudentAuthError'
  }
}

/** Largo máximo del nombre (el mismo del modelo del backend). */
export const NAME_MAX_LENGTH = 150

/** Mensaje si el nombre está vacío. */
export const NAME_REQUIRED_MESSAGE = 'Escribe tu nombre y apellido.'

/** Mensaje si el nombre es demasiado largo. */
export const NAME_TOO_LONG_MESSAGE = `El nombre puede tener hasta ${NAME_MAX_LENGTH} caracteres.`

/** Mensaje si no se pudo guardar el nombre por la conexión o un error del servidor. */
export const NAME_UNAVAILABLE_MESSAGE =
  'No se pudo guardar tu nombre. Verifica tu conexión e intenta nuevamente.'

/**
 * Error al guardar el nombre:
 * - `invalid-name`: vacío, demasiado largo o rechazado por el servidor.
 * - `unavailable`: sin conexión o un error inesperado.
 *
 * `message` se puede mostrar tal cual.
 */
export class UserNameError extends Error {
  constructor(
    readonly code: 'invalid-name' | 'unavailable',
    message: string,
  ) {
    super(message)
    this.name = 'UserNameError'
  }
}

/** Sesión verificada: quién es y qué rol tiene. */
export interface AuthSession {
  user: SessionUser
  role: WhitelistRole
}

/** Respuesta de `GET /auth/yo/`. */
interface CurrentUserResponse {
  /** Id en la whitelist; null en un superusuario que no está en ella. */
  id: number | null
  correo: string
  nombre: string
  /** null en un superusuario de Django que no está en la whitelist. */
  rol: WhitelistRole | null
}

/**
 * Pide a la API los datos de la sesión actual.
 *
 * @returns La sesión, o null si no hay token, el token venció o el correo ya
 * no está autorizado.
 * @throws {StudentAuthError} `unavailable` si no se pudo consultar.
 */
export async function restoreSession(): Promise<AuthSession | null> {
  if (!getToken()) {
    setCurrentUser(null)
    return null
  }

  let data: CurrentUserResponse
  try {
    data = await apiRequest<CurrentUserResponse>('/auth/yo/')
  } catch (error) {
    // 401: token inválido. 403: correo fuera de la whitelist o revocado.
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      clearSession()
      return null
    }
    throw new StudentAuthError('unavailable')
  }

  // Sin rol no hay panel al cual entrar. Quien tiene rol está en la
  // whitelist, así que también tiene id.
  if (!data.rol || data.id === null) {
    clearSession()
    return null
  }

  const user = toSessionUser(data, data.id)
  setCurrentUser(user)
  return { user, role: data.rol }
}

/** Convierte la respuesta de `/auth/yo/` en el usuario de la sesión. */
function toSessionUser(data: CurrentUserResponse, id: number): SessionUser {
  const email = data.correo.trim().toLowerCase()
  return { uid: email, id, email, name: (data.nombre ?? '').trim() }
}

/**
 * Guarda o corrige el nombre de la persona con sesión (`PATCH /auth/yo/`).
 *
 * @param name - Nombre y apellido. Se recortan los espacios de los extremos.
 * @returns El usuario de la sesión con el nombre nuevo.
 * @throws {UserNameError} `invalid-name` o `unavailable`.
 */
export async function updateUserName(name: string): Promise<SessionUser> {
  const trimmed = name.trim()
  // Se revisa antes de llamar a la API; el servidor vuelve a revisarlo.
  if (trimmed === '') throw new UserNameError('invalid-name', NAME_REQUIRED_MESSAGE)
  if (trimmed.length > NAME_MAX_LENGTH) throw new UserNameError('invalid-name', NAME_TOO_LONG_MESSAGE)

  let data: CurrentUserResponse
  try {
    data = await apiRequest<CurrentUserResponse>('/auth/yo/', { method: 'PATCH', body: { nombre: trimmed } })
  } catch (error) {
    // 400: el servidor explica el motivo en campos.nombre.
    const reason = error instanceof ApiError && error.status === 400 ? error.fields.nombre?.[0] : undefined
    if (reason) throw new UserNameError('invalid-name', reason)
    throw new UserNameError('unavailable', NAME_UNAVAILABLE_MESSAGE)
  }

  // Quien tiene sesión está en la whitelist, así que la respuesta trae su id.
  const current = getCurrentUser()
  const user = toSessionUser(data, data.id ?? current?.id ?? 0)
  setCurrentUser(user)
  return user
}

/**
 * Inicia sesión con correo y contraseña y devuelve el usuario y su rol.
 *
 * @param email - Correo institucional (@ucen.cl). Es el nombre de usuario en Django.
 * @param password - Contraseña de la cuenta.
 * @throws {StudentAuthError} Si el correo, las credenciales o la autorización fallan.
 */
export async function signInUser(email: string, password: string): Promise<AuthSession> {
  // 0. Antes de llamar a la API, se descarta cualquier correo que no sea @ucen.cl.
  if (validateInstitutionalEmail(email) !== 'valid') {
    throw new StudentAuthError('invalid-email')
  }

  // 1. La API valida el correo y la contraseña y entrega un token.
  try {
    const { token } = await apiRequest<{ token: string }>('/auth/token/', {
      method: 'POST',
      body: { username: email.trim().toLowerCase(), password },
      auth: false,
    })
    setToken(token)
  } catch (error) {
    // 400: el usuario o la contraseña no coinciden. El mensaje dice cuántos
    // intentos quedan (se cuentan también los correos que no existen, así
    // que no revela cuáles están registrados).
    if (error instanceof ApiError && error.status === 400) {
      throw new StudentAuthError('invalid-credentials', error.message)
    }
    // 429: demasiados intentos fallidos. El mensaje dice cuántos minutos faltan.
    if (error instanceof ApiError && error.status === 429) {
      throw new StudentAuthError('locked', error.message)
    }
    throw new StudentAuthError('unavailable')
  }

  // 2. La whitelist confirma que el correo está autorizado y da su rol.
  try {
    const session = await restoreSession()
    if (!session) throw new StudentAuthError('unauthorized')
    return session
  } catch (error) {
    // Por seguridad, si no se pudo verificar no queda ningún token guardado.
    clearSession()
    throw error
  }
}

/**
 * Cierra la sesión: la borra en este navegador y avisa al servidor
 * (`POST /auth/salir/`) para que el token deje de servir.
 *
 * La sesión local se borra **primero**, así la pantalla sale de inmediato
 * aunque el servidor tarde o no responda. Si el aviso falla (sin conexión,
 * token ya vencido o revocado), no se muestra error: la sesión ya está cerrada
 * en el navegador y el token vence solo.
 */
export async function signOutUser(): Promise<void> {
  const token = getToken()
  clearSession()
  if (!token) return

  try {
    await apiRequest('/auth/salir/', { method: 'POST', token })
  } catch {
    // Sin efecto para el usuario: ver el comentario de la función.
  }
}
