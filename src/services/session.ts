/**
 * @module services/session
 *
 * Datos de la sesión abierta contra la API de Django (HU-08).
 *
 * - El token se guarda en `localStorage`, para que la sesión siga abierta al
 *   recargar la página.
 * - El usuario se guarda solo en memoria: se vuelve a pedir a la API en cada
 *   carga, así un correo revocado no sigue entrando con datos antiguos.
 *
 * Los servicios que necesitan saber quién está conectado lo leen desde aquí.
 */

/** Usuario con sesión abierta. */
export interface SessionUser {
  /** Identificador estable de la cuenta. Hoy es el correo en minúsculas. */
  uid: string
  /**
   * Id del usuario en la whitelist del backend. Es el que la API pide como
   * `estudiante` al crear una reflexión.
   */
  id: number
  email: string
  /** Nombre y apellido. Vacío si la persona aún no lo escribe (la app se lo pide al entrar). */
  name: string
}

/**
 * Por qué se cerró la sesión:
 * - `expired`: el token pasó su plazo (la API respondió `sesion_vencida`).
 *   El login lo avisa para que la persona sepa por qué tiene que volver a entrar.
 * - `closed`: cualquier otro motivo (cerrar sesión, token inválido o acceso revocado).
 */
export type SessionEndReason = 'expired' | 'closed'

/** Clave del token en `localStorage`. */
export const TOKEN_STORAGE_KEY = 'reflexia_auth_token'

// Copia en memoria por si el navegador bloquea localStorage.
let memoryToken: string | null = null
let currentUser: SessionUser | null = null
// Funciones que se avisan cuando la sesión se cierra.
const endListeners = new Set<(reason: SessionEndReason) => void>()

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return memoryToken
  }
}

export function setToken(token: string): void {
  memoryToken = token
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token)
  } catch {
    // Sin localStorage la sesión dura hasta recargar la página.
  }
}

export function getCurrentUser(): SessionUser | null {
  return currentUser
}

export function setCurrentUser(user: SessionUser | null): void {
  currentUser = user
}

/** Borra el token y el usuario, y avisa a quienes escuchan con el motivo. */
export function clearSession(reason: SessionEndReason = 'closed'): void {
  memoryToken = null
  currentUser = null
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
  } catch {
    // Nada que borrar si localStorage está bloqueado.
  }
  endListeners.forEach((listener) => listener(reason))
}

/** Escucha el cierre de sesión. Devuelve la función para dejar de escuchar. */
export function onSessionEnd(listener: (reason: SessionEndReason) => void): () => void {
  endListeners.add(listener)
  return () => {
    endListeners.delete(listener)
  }
}
