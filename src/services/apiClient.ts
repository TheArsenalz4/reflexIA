/**
 * @module services/apiClient
 *
 * Única puerta de entrada a la API de Django.
 *
 * Agrega el token a cada petición y convierte los errores al formato uniforme
 * del backend: `{ error, mensaje, campos }`.
 *
 * La dirección de la API sale **solo** de la variable de entorno
 * `VITE_API_URL` (por ejemplo, `http://localhost:8000/api` en desarrollo o la
 * URL de Render en producción). Nunca se escribe en el código.
 */

import { env } from '../config/env'
import { clearSession, getToken } from './session'

/** Mensaje cuando falta la variable de entorno con la dirección de la API. */
export const MISSING_API_URL_MESSAGE =
  'Falta configurar la dirección de la API: define VITE_API_URL en el archivo .env ' +
  '(por ejemplo, VITE_API_URL=http://localhost:8000/api) y reinicia el servidor de Vite.'

/**
 * Dirección base de la API, sin barra final.
 *
 * Se lee en cada petición (y no al cargar el módulo) para que, si falta, la
 * aplicación igual se abra y muestre un error claro en vez de una pantalla
 * en blanco.
 *
 * @throws {ApiError} `configuracion` si `VITE_API_URL` no está definida.
 */
export function getApiBaseUrl(): string {
  const url = (env.apiUrl ?? '').trim().replace(/\/+$/, '')
  if (!url) {
    throw new ApiError(0, 'configuracion', MISSING_API_URL_MESSAGE)
  }
  return url
}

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
  /**
   * Token a enviar en vez del de la sesión actual. Sirve para avisar al
   * servidor del cierre de sesión cuando el token local ya se borró.
   */
  token?: string
}

/**
 * Hace una petición a la API y devuelve el JSON de la respuesta.
 *
 * @param path - Ruta dentro de la API, con barra al final (por ejemplo, "/auth/yo/").
 * @throws {ApiError} Si falta `VITE_API_URL`, no hay conexión o la API responde con error.
 */
export async function apiRequest<T>(
  path: string,
  { method = 'GET', body, auth = true, token: explicitToken }: RequestOptions = {},
): Promise<T> {
  const baseUrl = getApiBaseUrl()
  const token = auth ? (explicitToken ?? getToken()) : null
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Token ${token}`

  let response: Response
  try {
    response = await fetch(`${baseUrl}${path}`, {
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
    const error = (data ?? {}) as { error?: string; mensaje?: string; campos?: Record<string, string[]> }

    // El token ya no sirve: se cierra la sesión, indicando si fue porque
    // venció. Se compara con el token actual para no cerrar una sesión nueva
    // por una respuesta atrasada.
    if (response.status === 401 && token && token === getToken()) {
      clearSession(error.error === 'sesion_vencida' ? 'expired' : 'closed')
    }
    throw new ApiError(
      response.status,
      error.error ?? 'error_servidor',
      error.mensaje ?? 'El servidor no pudo completar la solicitud.',
      error.campos,
    )
  }

  return data as T
}
