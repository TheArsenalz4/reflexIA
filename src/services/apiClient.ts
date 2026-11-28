/**
 * @module services/apiClient
 *
 * Única puerta de entrada a la API de Django.
 *
 * Agrega el token a cada petición y convierte los errores al formato uniforme
 * del backend: `{ error, mensaje, campos }`.
 *
 * En desarrollo, las rutas `/api` pasan por el proxy de Vite (vite.config.ts).
 * `VITE_API_URL` permite apuntar a otra dirección.
 */

import { clearSession, getToken } from './session'

const API_BASE_URL = import.meta.env.VITE_API_URL ?? '/api'

/** Error de la API. `status` es 0 si no se pudo conectar con el servidor. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string[]> = {},
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  /** false para no enviar el token (por ejemplo, al iniciar sesión). */
  auth?: boolean
}

/**
 * Hace una petición a la API y devuelve el JSON de la respuesta.
 *
 * @param path - Ruta dentro de la API, con barra al final (por ejemplo, "/auth/yo/").
 * @throws {ApiError} Si no hay conexión o la API responde con error.
 */
export async function apiRequest<T>(
  path: string,
  { method = 'GET', body, auth = true }: RequestOptions = {},
): Promise<T> {
  const token = auth ? getToken() : null
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Token ${token}`

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'sin_conexion', 'No se pudo conectar con el servidor.')
  }

  // 204 (por ejemplo, al eliminar) no trae contenido.
  const data: unknown = response.status === 204 ? null : await response.json().catch(() => null)

  if (!response.ok) {
    // El token ya no sirve: se cierra la sesión. Se compara con el token
    // actual para no cerrar una sesión nueva por una respuesta atrasada.
    if (response.status === 401 && token && token === getToken()) clearSession()

    const error = (data ?? {}) as { error?: string; mensaje?: string; campos?: Record<string, string[]> }
    throw new ApiError(
      response.status,
      error.error ?? 'error_servidor',
      error.mensaje ?? 'El servidor no pudo completar la solicitud.',
      error.campos,
    )
  }

  return data as T
}
