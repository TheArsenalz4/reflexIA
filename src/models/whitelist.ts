/**
 * @module models/whitelist
 *
 * Tipos y constantes para la Historia de Usuario 1:
 * Gestión de la whitelist de correos autorizados (RF-01 / RNF-02).
 *
 * Centralizado en src/models/ para que el inicio de sesión (RF-08)
 * pueda consultar el acceso sin depender del feature admin-whitelist/.
 */

// ─────────────────────────────────────────────
// Constantes
// ─────────────────────────────────────────────

/** Único dominio institucional permitido (RNF-02). */
export const INSTITUTIONAL_DOMAIN = '@ucen.cl';

/**
 * Perfiles que pueden estar en la whitelist: solo estudiantes y
 * profesores de la asignatura de práctica profesional.
 */
export const WHITELIST_ROLES = ['student', 'teacher', 'admin'] as const;

export const WHITELIST_STATUSES = ['active', 'revoked'] as const;

// ─────────────────────────────────────────────
// Entradas de la whitelist
// ─────────────────────────────────────────────

/** Perfil del usuario autorizado. */
export type WhitelistRole = (typeof WHITELIST_ROLES)[number];

/** `active` puede ingresar; `revoked` tiene el acceso revocado. */
export type WhitelistStatus = (typeof WHITELIST_STATUSES)[number];

/** Textos de la interfaz para cada perfil. */
export const ROLE_LABELS: Record<WhitelistRole, string> = {
  student: 'Estudiante',
  teacher: 'Profesor guía',
  admin: 'Administrador',
};

/** Textos de la interfaz para cada estado. */
export const STATUS_LABELS: Record<WhitelistStatus, string> = {
  active: 'Activo',
  revoked: 'Revocado',
};

/**
 * Correo autorizado.
 *
 * Es un `type` (no `interface`) para que sea compatible con el
 * componente global `Table`, que exige `Record<string, unknown>`.
 */
export type WhitelistEntry = {
  /** Identificador único que entrega la API. */
  id: string;
  /** Correo institucional en minúsculas (e.g. "usuario@ucen.cl"). */
  email: string;
  role: WhitelistRole;
  status: WhitelistStatus;
  /** Fecha en que se autorizó el correo (ISO 8601). En la tabla, "Autorizado el". */
  addedAt: string;
  /** Fecha de revocación (ISO 8601) o null si está activo. */
  revokedAt: string | null;
  /**
   * Si la cuenta ya creó su contraseña. `false` con estado `active` es una
   * **invitación pendiente**: se le puede reenviar el correo. `null` si el
   * servidor no lo informa (un backend anterior a las contraseñas por correo).
   */
  accountActivated: boolean | null;
};

/**
 * Resultado de la invitación por correo que envió una acción (autorizar,
 * restablecer o cargar masivamente). El backend la envía sola al autorizar
 * un correo cuya cuenta aún no tiene contraseña.
 *
 * - `{ sent: true }`: el correo salió.
 * - `{ sent: false, message }`: no salió; el correo igual quedó autorizado y
 *   `message` explica qué hacer ("Reenviar invitación").
 */
export type WhitelistInvitation = { sent: true } | { sent: false; message: string };

/** Resumen de la whitelist para las tarjetas de la vista. */
export interface WhitelistStats {
  total: number;
  active: number;
  revoked: number;
  students: number;
  teachers: number;
  admins: number;
  /** Correos activos que aún no crean su contraseña (invitación pendiente). */
  pendingInvitations: number;
}

// ─────────────────────────────────────────────
// Altas individuales y cargas masivas
// ─────────────────────────────────────────────

/** Datos para autorizar un correo. */
export interface AddEntryPayload {
  email: string;
  role: WhitelistRole;
}

/** Datos de una carga masiva: todos los correos con el mismo perfil. */
export interface BulkImportPayload {
  emails: string[];
  role: WhitelistRole;
}

/**
 * Resultado de revisar una línea de la carga masiva antes de importarla.
 *
 * - `new`: se agregará.
 * - `reactivate`: estaba revocado; se reactivará con el perfil elegido.
 * - `existing`: ya está activo; se omite.
 * - `duplicate`: se repite dentro del mismo archivo; se omite.
 * - `invalid-format`: no es un correo válido.
 * - `invalid-domain`: no es un correo `@ucen.cl`.
 */
export type BulkRowStatus =
  | 'new'
  | 'reactivate'
  | 'existing'
  | 'duplicate'
  | 'invalid-format'
  | 'invalid-domain';

/** Línea de la vista previa de la carga masiva. */
export interface BulkPreviewRow {
  /** Posición en el archivo (desde 1), para ubicar el error. */
  line: number;
  /** Valor tal como venía en el archivo. */
  value: string;
  status: BulkRowStatus;
}

/** Totales que devuelve el servicio tras una carga masiva. */
export interface BulkImportResult {
  added: number;
  reactivated: number;
  skipped: number;
  /** Correos autorizados cuya invitación no salió (quedan con la invitación pendiente). */
  invitationsFailed: number;
}
