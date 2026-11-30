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
 * Los errores se lanzan como `StudentAuthError` con un código corto; la vista
 * de login traduce ese código a un mensaje en español.
 */

import type { WhitelistRole } from '../models/whitelist'
import { validateInstitutionalEmail } from '../utils/institutionalEmail'
import { ApiError, apiRequest } from './apiClient'
import { clearSession, getToken, setCurrentUser, setToken, type SessionUser } from './session'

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

  const email = data.correo.trim().toLowerCase()
  const user: SessionUser = { uid: email, id: data.id, email, name: data.nombre }
  setCurrentUser(user)
  return { user, role: data.rol }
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
