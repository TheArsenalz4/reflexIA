/**
 * @module services/whitelistService
 *
 * Capa de servicio de la whitelist (HU-01 / RF-01 y RNF-02).
 *
 * La whitelist es la lista de correos autorizados a entrar a ReflexIA. Vive
 * en la API de Django, en `/usuarios/` (modelo `UsuarioAutorizado`). Al
 * autorizar un correo, el backend crea también su cuenta, sin contraseña, y
 * le envía solo una invitación por correo para que la cree. Al eliminarlo,
 * borra la cuenta.
 *
 * Solo la usa la administración (rol admin): listar, agregar, cargar
 * masivamente, revocar, restablecer, reenviar la invitación y eliminar
 * definitivamente. Los permisos los aplica el backend, no este archivo.
 *
 * El backend usa nombres en español; este archivo los traduce a los del
 * frontend (`correo` → `email`, `rol` → `role`, `estado` → `status`,
 * `fecha_registro` → `addedAt`, `fecha_revocacion` → `revokedAt`,
 * `cuenta_activada` → `accountActivated`, `invitacion` → `WhitelistInvitation`).
 */

import type {
  AddEntryPayload,
  BulkImportPayload,
  BulkImportResult,
  WhitelistEntry,
  WhitelistInvitation,
  WhitelistRole,
  WhitelistStatus,
} from '../models/whitelist'
import { normalizeEmail, validateInstitutionalEmail } from '../utils/institutionalEmail'
import { ApiError, apiRequest } from './apiClient'

/** Ruta de la whitelist dentro de la API. */
const USERS_PATH = '/usuarios/'

/**
 * Cuántas peticiones de la carga masiva se envían a la vez. Es bajo para no
 * saturar el servidor gratuito de Render.
 */
const IMPORT_CONCURRENCY = 5

/**
 * Motivos de error que el hook traduce a mensajes en español:
 * - `invalid-format` / `invalid-domain`: el correo no es válido o no es @ucen.cl.
 * - `already-active`: el correo ya tiene acceso.
 * - `not-found`: no existe el registro que se quiere modificar.
 */
export type WhitelistErrorCode =
  | 'invalid-format'
  | 'invalid-domain'
  | 'already-active'
  | 'not-found'

/** Error de la whitelist con un código que indica qué falló. */
export class WhitelistError extends Error {
  readonly code: WhitelistErrorCode

  constructor(code: WhitelistErrorCode) {
    super(code)
    this.name = 'WhitelistError'
    this.code = code
  }
}

// ─────────────────────────────────────────────
// Formato del backend
// ─────────────────────────────────────────────

/** Correo autorizado tal como lo entrega `/usuarios/`. */
interface ApiUser {
  id: number
  correo: string
  nombre: string
  rol: WhitelistRole
  estado: WhitelistStatus
  fecha_registro: string
  fecha_revocacion: string | null
  /** Si la cuenta ya creó su contraseña. */
  cuenta_activada?: boolean
  /**
   * Resultado de la invitación que envió esta misma petición: `{ enviada: true }`,
   * o el error (`error`, `mensaje`, `campos`) con `enviada: false`. null si no
   * invitaba a nadie, y siempre null al listar.
   */
  invitacion?: { enviada: boolean; mensaje?: string } | null
}

/** Registro modificado junto con el resultado de su invitación (null si no se envió ninguna). */
export interface WhitelistChange {
  entry: WhitelistEntry
  invitation: WhitelistInvitation | null
}

/** Mensaje si el servidor dice que la invitación no salió pero no explica por qué. */
const INVITATION_FAILED_MESSAGE =
  'No se pudo enviar la invitación. Vuelve a intentarlo más tarde con "Reenviar invitación".'

/** Campos que se pueden enviar al crear o modificar un correo autorizado. */
type ApiUserChanges = Partial<Pick<ApiUser, 'correo' | 'rol' | 'estado' | 'fecha_revocacion'>>

// ─────────────────────────────────────────────
// Funciones auxiliares (privadas de este archivo)
// ─────────────────────────────────────────────

/**
 * Indica si un valor es un rol válido. Es un "type guard": si devuelve true,
 * TypeScript sabe que `value` es de tipo `WhitelistRole`.
 */
function isWhitelistRole(value: unknown): value is WhitelistRole {
  return value === 'student' || value === 'teacher' || value === 'admin'
}

/**
 * Convierte un registro del backend en un `WhitelistEntry`, revisando que
 * cada campo tenga el tipo correcto. Si algo no cuadra, lanza un error en vez
 * de dejar pasar datos corruptos a la interfaz.
 */
function parseEntry(value: unknown): WhitelistEntry {
  const user = (value ?? {}) as Partial<ApiUser>
  if (
    typeof user.id !== 'number' ||
    typeof user.correo !== 'string' ||
    !isWhitelistRole(user.rol) ||
    (user.estado !== 'active' && user.estado !== 'revoked') ||
    typeof user.fecha_registro !== 'string' ||
    (user.fecha_revocacion !== null && typeof user.fecha_revocacion !== 'string')
  ) {
    throw new Error(`El registro de whitelist "${String(user.id)}" tiene un formato inválido.`)
  }

  return {
    // El id del backend es un número; la interfaz trabaja con texto.
    id: String(user.id),
    email: user.correo,
    role: user.rol,
    status: user.estado,
    addedAt: user.fecha_registro,
    revokedAt: user.fecha_revocacion,
    // Un backend anterior a las contraseñas por correo no envía este campo.
    accountActivated: typeof user.cuenta_activada === 'boolean' ? user.cuenta_activada : null,
  }
}

/** Lee el resultado de la invitación de una respuesta de `/usuarios/`. */
function parseInvitation(value: unknown): WhitelistInvitation | null {
  const invitation = (value as Partial<ApiUser> | null)?.invitacion
  if (!invitation) return null
  if (invitation.enviada) return { sent: true }
  return { sent: false, message: invitation.mensaje || INVITATION_FAILED_MESSAGE }
}

/** Convierte la respuesta de crear o modificar en el registro y su invitación. */
function parseChange(value: unknown): WhitelistChange {
  return { entry: parseEntry(value), invitation: parseInvitation(value) }
}

/** Valida el correo (formato y dominio @ucen.cl) y lo devuelve normalizado. */
function validateEmail(email: string): string {
  const validation = validateInstitutionalEmail(email)
  if (validation !== 'valid') throw new WhitelistError(validation)
  return normalizeEmail(email)
}

/** Un 404 del backend significa que el correo ya no está en la lista. */
function translateNotFound(error: unknown): never {
  if (error instanceof ApiError && error.status === 404) throw new WhitelistError('not-found')
  throw error
}

/** Ruta de un correo autorizado. */
function userPath(id: string): string {
  return `${USERS_PATH}${encodeURIComponent(id)}/`
}

/** Pide la lista completa al backend. */
async function fetchAll(): Promise<WhitelistEntry[]> {
  const data = await apiRequest<unknown>(USERS_PATH)
  if (!Array.isArray(data)) throw new Error('La API devolvió la whitelist con un formato inválido.')
  return data.map(parseEntry)
}

/** Crea un correo autorizado, activo y con el rol indicado. El backend le envía la invitación. */
async function create(email: string, role: WhitelistRole): Promise<WhitelistChange> {
  const body: ApiUserChanges = { correo: email, rol: role }
  return parseChange(await apiRequest(USERS_PATH, { method: 'POST', body }))
}

/** Modifica solo los campos indicados de un correo autorizado. */
async function update(id: string, changes: ApiUserChanges): Promise<WhitelistChange> {
  try {
    return parseChange(await apiRequest(userPath(id), { method: 'PATCH', body: changes }))
  } catch (error) {
    return translateNotFound(error)
  }
}

/** Reactiva un correo revocado con el rol elegido. */
function reactivate(id: string, role: WhitelistRole): Promise<WhitelistChange> {
  return update(id, { rol: role, estado: 'active', fecha_revocacion: null })
}

/**
 * Ejecuta `task` sobre cada elemento, con a lo más `limit` tareas a la vez.
 * Si una falla, se espera a que terminen las demás del mismo grupo y se
 * lanza el error.
 */
async function runInGroups<T>(items: T[], limit: number, task: (item: T) => Promise<unknown>) {
  for (let start = 0; start < items.length; start += limit) {
    await Promise.all(items.slice(start, start + limit).map(task))
  }
}

// ─────────────────────────────────────────────
// Servicio público
// ─────────────────────────────────────────────

/** Operaciones de la whitelist. Los hooks llaman a este objeto; las vistas no (regla R4). */
export const whitelistService = {
  /** Lista todos los registros, del más reciente al más antiguo. Solo admin. */
  async fetchEntries(): Promise<WhitelistEntry[]> {
    const entries = await fetchAll()
    // Se ordena por la fecha real y no por el texto: el backend envía la zona
    // horaria de Chile, que cambia entre -03:00 y -04:00 según la época del año.
    return entries.sort((a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt))
  },

  /**
   * Agrega un correo con un rol. Si el correo existía pero estaba revocado,
   * se reactiva (`reactivated: true`) en vez de crear un registro nuevo.
   *
   * Primero intenta crearlo. Si el backend responde que el correo ya existe,
   * lo busca en la lista para saber si está activo o revocado.
   *
   * `invitation` dice si salió la invitación por correo. Si no salió, el
   * correo igual queda autorizado.
   *
   * @throws {WhitelistError} `invalid-format`, `invalid-domain` o `already-active`.
   */
  async addEntry(payload: AddEntryPayload): Promise<WhitelistChange & { reactivated: boolean }> {
    const email = validateEmail(payload.email)

    try {
      return { ...(await create(email, payload.role)), reactivated: false }
    } catch (error) {
      // El formato y el dominio ya se revisaron: un error en `correo` es que ya existe.
      const isDuplicate = error instanceof ApiError && error.status === 400 && 'correo' in error.fields
      if (!isDuplicate) throw error

      const existing = (await fetchAll()).find((entry) => entry.email === email)
      if (!existing) throw error
      if (existing.status === 'active') throw new WhitelistError('already-active')

      return { ...(await reactivate(existing.id, payload.role)), reactivated: true }
    }
  },

  /**
   * Carga masiva: agrega o reactiva varios correos con el mismo rol.
   * Devuelve cuántos se agregaron, cuántos se reactivaron, cuántos se
   * omitieron (inválidos, repetidos en la lista o que ya estaban activos) y
   * a cuántos no les llegó la invitación por correo.
   *
   * El backend no tiene una ruta para cargar varios a la vez: se envía una
   * petición por correo, de a `IMPORT_CONCURRENCY`. Si una falla, los correos
   * ya enviados quedan guardados y se lanza el error.
   */
  async importEntries(payload: BulkImportPayload): Promise<BulkImportResult> {
    // Se pide la lista una sola vez y se guarda en un Map (correo → registro)
    // para consultar rápido si cada correo ya existe.
    const entries = new Map((await fetchAll()).map((entry) => [entry.email, entry]))
    const result: BulkImportResult = { added: 0, reactivated: 0, skipped: 0, invitationsFailed: 0 }
    // Correos que hay que crear y registros revocados que hay que reactivar.
    const toCreate: string[] = []
    const toReactivate: WhitelistEntry[] = []
    // Correos ya procesados, para omitir los repetidos dentro de la misma carga.
    const seen = new Set<string>()

    // Se clasifica cada correo de la carga.
    for (const rawEmail of payload.emails) {
      // Inválido o de otro dominio → se omite.
      if (validateInstitutionalEmail(rawEmail) !== 'valid') {
        result.skipped++
        continue
      }

      // Repetido dentro de la misma carga → se omite.
      const email = normalizeEmail(rawEmail)
      if (seen.has(email)) {
        result.skipped++
        continue
      }
      seen.add(email)

      // Ya tiene acceso activo → se omite. Existía revocado → se reactiva.
      // No existía → se crea.
      const existing = entries.get(email)
      if (existing?.status === 'active') result.skipped++
      else if (existing) toReactivate.push(existing)
      else toCreate.push(email)
    }

    /** Cuenta las invitaciones que no salieron. */
    const countInvitation = ({ invitation }: WhitelistChange) => {
      if (invitation && !invitation.sent) result.invitationsFailed++
    }

    await runInGroups(toCreate, IMPORT_CONCURRENCY, async (email) => {
      countInvitation(await create(email, payload.role))
      result.added++
    })
    await runInGroups(toReactivate, IMPORT_CONCURRENCY, async (entry) => {
      countInvitation(await reactivate(entry.id, payload.role))
      result.reactivated++
    })

    return result
  },

  /** Revoca el acceso de un correo (deja de poder entrar de inmediato). */
  async revokeAccess(id: string): Promise<WhitelistEntry> {
    const { entry } = await update(id, { estado: 'revoked', fecha_revocacion: new Date().toISOString() })
    return entry
  },

  /**
   * Restablece el acceso de un correo revocado. Si su cuenta aún no tenía
   * contraseña, el backend le vuelve a enviar la invitación (`invitation`).
   */
  async restoreAccess(id: string): Promise<WhitelistChange> {
    return update(id, { estado: 'active', fecha_revocacion: null })
  },

  /**
   * Reenvía la invitación por correo a una cuenta que aún no creó su
   * contraseña (enlace vencido, envío fallido o cupo diario agotado).
   *
   * @returns El mensaje del servidor ("Invitación enviada a …").
   * @throws {WhitelistError} `not-found` si el correo ya no está en la lista.
   * @throws {ApiError} `409` si la cuenta ya está activada (`cuenta_activada`)
   *   o el correo está revocado (`acceso_revocado`); `503` si el correo no
   *   salió (`correo_no_enviado`). Todos traen un mensaje en español.
   */
  async resendInvitation(id: string): Promise<string> {
    try {
      const { mensaje } = await apiRequest<{ mensaje: string }>(`${userPath(id)}invitar/`, { method: 'POST' })
      return mensaje
    } catch (error) {
      return translateNotFound(error)
    }
  },

  /**
   * Elimina definitivamente un correo (CAM-24). No se puede deshacer: el
   * backend borra en cascada su cuenta, sus intentos del cuestionario, sus
   * reflexiones y sus notas.
   *
   * @throws {WhitelistError} `not-found` si el correo ya no estaba en la lista.
   */
  async deleteEntry(id: string): Promise<void> {
    try {
      await apiRequest<null>(userPath(id), { method: 'DELETE' })
    } catch (error) {
      translateNotFound(error)
    }
  },
}
