/**
 * @module views/admin-whitelist/hooks/useWhitelist
 *
 * Estado y acciones de la whitelist para HU-01 / RF-01: carga de la
 * lista, filtros de búsqueda, altas, cargas masivas, revocación,
 * restablecimiento, reenvío de la invitación y eliminación definitiva de
 * accesos.
 *
 * Al autorizar o restablecer un correo, el backend envía solo la invitación
 * para crear la contraseña. Si no sale, el correo igual queda autorizado y el
 * aviso lo dice, para reenviarla con "Reenviar invitación".
 *
 * Las acciones actualizan la lista local con la respuesta del servicio,
 * sin volver a mostrar la carga, y dejan un aviso (`notice`). El aviso se
 * muestra como un toast fijo (`ActionNotice`), que decide cuándo ocultarlo.
 *
 * Cada invitación cuesta un correo del cupo diario de Brevo y el backend no
 * guarda cuándo se envió la última. Por eso, después de que una invitación
 * sale (reenvío, o automática al autorizar o restablecer), su botón queda en
 * espera durante `INVITATION_COOLDOWN_MS`, y un reenvío repetido se ignora.
 */

import { useState, useCallback, useEffect, useMemo, useRef } from 'react';

import type {
  WhitelistEntry,
  WhitelistRole,
  WhitelistStatus,
  WhitelistStats,
  AddEntryPayload,
  BulkImportPayload,
  BulkImportResult,
  WhitelistInvitation,
} from '../../../models/whitelist';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError } from '../../../services/apiClient';
import { whitelistService, WhitelistError } from '../../../services/whitelistService';
import { normalizeEmail } from '../../../utils/institutionalEmail';

// ─────────────────────────────────────────────
// Tipos
// ─────────────────────────────────────────────

/** Filtro por estado: todos, activos o revocados. */
export type StatusFilter = 'all' | WhitelistStatus;
/** Filtro por perfil: todos, estudiantes, profesores o administradores. */
export type RoleFilter = 'all' | WhitelistRole;

/** Los tres filtros de la barra de búsqueda. */
export interface WhitelistFilters {
  /** Texto buscado dentro del correo. */
  query: string;
  status: StatusFilter;
  role: RoleFilter;
}

/** Aviso que se muestra sobre la lista tras una acción. */
export interface WhitelistNotice {
  /** Cambia en cada aviso para reiniciar el temporizador. */
  id: number;
  tone: 'success' | 'error';
  message: string;
}

/** Acción en curso sobre un correo: cada botón de la fila muestra su propia carga. */
export type WhitelistAction = 'revoke' | 'restore' | 'resend' | 'delete';

/** Resultado de una acción que puede fallar con un mensaje para el usuario. */
export type ActionResult = { ok: true } | { ok: false; message: string };

/** Estado y acciones expuestos por el hook. */
export interface UseWhitelistReturn {
  /** Todas las entradas (sin filtrar). */
  entries: WhitelistEntry[];
  /** Entradas que cumplen los filtros actuales. */
  filteredEntries: WhitelistEntry[];
  stats: WhitelistStats;
  /** Si se está cargando la lista por primera vez o al reintentar. */
  isLoading: boolean;
  /** Mensaje de error de la carga (null si no hay error). */
  error: string | null;
  retry: () => Promise<void>;

  filters: WhitelistFilters;
  setQuery: (query: string) => void;
  setStatusFilter: (status: StatusFilter) => void;
  setRoleFilter: (role: RoleFilter) => void;
  clearFilters: () => void;
  hasActiveFilters: boolean;

  /** Si la entrada tiene una revocación, restablecimiento, reenvío o eliminación en curso. */
  isPending: (id: string) => boolean;
  /** Qué acción está en curso sobre la entrada (null si ninguna). */
  pendingAction: (id: string) => WhitelistAction | null;
  addEntry: (payload: AddEntryPayload) => Promise<ActionResult>;
  importEntries: (payload: BulkImportPayload) => Promise<ActionResult>;
  revokeAccess: (entry: WhitelistEntry) => Promise<void>;
  restoreAccess: (entry: WhitelistEntry) => Promise<void>;
  /** Reenvía la invitación por correo a una cuenta que aún no creó su contraseña. */
  resendInvitation: (entry: WhitelistEntry) => Promise<void>;
  /**
   * Si a la entrada se le envió una invitación hace menos de
   * `INVITATION_COOLDOWN_MS`: su botón de reenviar queda desactivado.
   */
  isInvitationRecentlySent: (id: string) => boolean;
  /** Elimina definitivamente el correo y todo lo que el estudiante guardó (CAM-24). */
  deleteEntry: (entry: WhitelistEntry) => Promise<void>;

  notice: WhitelistNotice | null;
  dismissNotice: () => void;
}

// ─────────────────────────────────────────────
// Constantes y funciones auxiliares
// ─────────────────────────────────────────────

/** Filtros vacíos: muestran todos los correos. */
const EMPTY_FILTERS: WhitelistFilters = { query: '', status: 'all', role: 'all' };

/**
 * Tiempo de espera para volver a reenviar una invitación (1 minuto): evita
 * gastar el cupo diario de Brevo con varios clics seguidos.
 */
export const INVITATION_COOLDOWN_MS = 60_000;

/** Mensaje para errores que no vienen del servicio (por ejemplo, sin conexión). */
const GENERIC_ERROR =
  'No se pudo completar la acción. Verifica tu conexión e intenta nuevamente.';

/**
 * Traduce un error a un mensaje que explica cómo corregirlo. Los mensajes de
 * la API ya vienen en español; se prefiere el del campo, que es más preciso.
 */
function toMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 0 && error.code === 'sin_conexion') return GENERIC_ERROR;
    return Object.values(error.fields)[0]?.[0] ?? error.message;
  }
  if (!(error instanceof WhitelistError)) return GENERIC_ERROR;

  switch (error.code) {
    case 'invalid-format':
      return 'El correo no tiene un formato válido. Escríbelo como usuario@ucen.cl.';
    case 'invalid-domain':
      return 'Solo se pueden autorizar correos institucionales @ucen.cl.';
    case 'already-active':
      return 'Este correo ya está autorizado y tiene el acceso activo.';
    case 'not-found':
      return 'No encontramos este correo en la lista. Recarga la página e intenta nuevamente.';
  }
}

/** Texto que se agrega al aviso cuando la invitación salió. */
const INVITATION_SENT_TEXT = 'Se le envió la invitación por correo para crear su contraseña.';

/**
 * Arma el aviso de una acción que puede haber enviado la invitación.
 * Si la invitación no salió, el aviso es de error aunque el correo haya
 * quedado autorizado, para que el administrador la reenvíe.
 */
function describeWithInvitation(
  base: string,
  invitation: WhitelistInvitation | null,
): Pick<WhitelistNotice, 'tone' | 'message'> {
  if (!invitation) return { tone: 'success', message: base };
  if (invitation.sent) return { tone: 'success', message: `${base} ${INVITATION_SENT_TEXT}` };
  return { tone: 'error', message: `${base} ${invitation.message}` };
}

/** Arma el aviso tras una carga masiva. */
function describeImport({
  added,
  reactivated,
  skipped,
  invitationsFailed,
}: BulkImportResult): Pick<WhitelistNotice, 'tone' | 'message'> {
  const parts = [`${added} ${added === 1 ? 'correo agregado' : 'correos agregados'}`];
  if (reactivated > 0) {
    parts.push(`${reactivated} ${reactivated === 1 ? 'reactivado' : 'reactivados'}`);
  }
  if (skipped > 0) {
    parts.push(`${skipped} ${skipped === 1 ? 'omitido' : 'omitidos'}`);
  }
  const summary = `Carga masiva completada: ${parts.join(', ')}.`;
  if (invitationsFailed === 0) return { tone: 'success', message: summary };

  const failed =
    invitationsFailed === 1
      ? '1 invitación no se pudo enviar'
      : `${invitationsFailed} invitaciones no se pudieron enviar`;
  return {
    tone: 'error',
    message: `${summary} ${failed}: aparecen con la invitación pendiente; reenvíalas más tarde con "Reenviar invitación".`,
  };
}

/**
 * Calcula los números de las tarjetas de resumen. Los roles y las invitaciones
 * pendientes se cuentan solo entre los activos.
 */
function computeStats(entries: WhitelistEntry[]): WhitelistStats {
  const active = entries.filter((e) => e.status === 'active');
  return {
    total: entries.length,
    // Activos que aún no crean su contraseña (false; null = el servidor no lo informa).
    pendingInvitations: active.filter((e) => e.accountActivated === false).length,
    active: active.length,
    revoked: entries.length - active.length,
    students: active.filter((e) => e.role === 'student').length,
    teachers: active.filter((e) => e.role === 'teacher').length,
    admins: active.filter((e) => e.role === 'admin').length,
  };
}

/** Reemplaza una entrada por su versión actualizada, o la agrega al inicio. */
function upsert(entries: WhitelistEntry[], updated: WhitelistEntry): WhitelistEntry[] {
  const exists = entries.some((e) => e.id === updated.id);
  return exists
    ? entries.map((e) => (e.id === updated.id ? updated : e))
    : [updated, ...entries];
}

// ─────────────────────────────────────────────
// Hook
// ─────────────────────────────────────────────

/** Hook con toda la lógica de la pantalla de whitelist (la vista solo la muestra). */
export function useWhitelist(): UseWhitelistReturn {
  // Correo de quien administra, para no dejarlo eliminar su propia cuenta.
  const { user } = useAuth();
  const [entries, setEntries] = useState<WhitelistEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<WhitelistFilters>(EMPTY_FILTERS);
  // Correos con una acción en curso (revocar, restablecer, reenviar o eliminar), por id.
  const [pendingActions, setPendingActions] = useState<ReadonlyMap<string, WhitelistAction>>(new Map());
  const [notice, setNotice] = useState<WhitelistNotice | null>(null);
  // Correos a los que se les envió una invitación hace menos de INVITATION_COOLDOWN_MS.
  const [recentlySent, setRecentlySent] = useState<ReadonlySet<string>>(new Set());

  // Copias inmediatas de lo anterior: el estado de React se actualiza en el
  // render siguiente, y un doble clic llega antes. Con las copias, el segundo
  // clic ya ve la acción en curso o la espera.
  const pendingRef = useRef(new Set<string>());
  const recentlySentRef = useRef(new Set<string>());
  // Temporizadores que terminan cada espera, por id (se cancelan al salir).
  const cooldownTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  // Identifica la consulta más reciente; las anteriores se ignoran.
  const latestRequestRef = useRef(0);
  // Contador para dar un id distinto a cada aviso.
  const noticeIdRef = useRef(0);

  // ── Carga ──────────────────────────────────

  /**
   * Pide la lista al servicio.
   * @param silent - true actualiza "por detrás", sin mostrar la carga ni el
   *   error (se usa después de una carga masiva).
   */
  const load = useCallback(async (silent: boolean) => {
    const requestId = ++latestRequestRef.current;

    try {
      if (!silent) {
        setIsLoading(true);
        setError(null);
      }

      const loaded = await whitelistService.fetchEntries();
      if (requestId !== latestRequestRef.current) return;

      setEntries(loaded);
    } catch {
      if (requestId !== latestRequestRef.current) return;

      // Una actualización silenciosa que falla conserva la lista actual.
      if (!silent) {
        setError(
          'No se pudo cargar la lista de correos autorizados. ' +
          'Verifica tu conexión e intenta nuevamente.',
        );
      }
    } finally {
      if (requestId === latestRequestRef.current) setIsLoading(false);
    }
  }, []);

  // Carga la lista una vez, al abrir la pantalla.
  useEffect(() => {
    load(false);
  }, [load]);

  const retry = useCallback(() => load(false), [load]);

  // ── Avisos ─────────────────────────────────

  /** Muestra un aviso de éxito o de error sobre la lista. */
  const showNotice = useCallback((tone: WhitelistNotice['tone'], message: string) => {
    noticeIdRef.current += 1;
    setNotice({ id: noticeIdRef.current, tone, message });
  }, []);

  const dismissNotice = useCallback(() => setNotice(null), []);

  // ── Espera después de enviar una invitación ──

  /** Deja la invitación del correo en espera durante INVITATION_COOLDOWN_MS. */
  const markInvitationSent = useCallback((id: string) => {
    recentlySentRef.current.add(id);
    setRecentlySent(new Set(recentlySentRef.current));

    // Si ya había una espera, se reinicia.
    const timers = cooldownTimersRef.current;
    clearTimeout(timers.get(id));
    timers.set(
      id,
      setTimeout(() => {
        timers.delete(id);
        recentlySentRef.current.delete(id);
        setRecentlySent(new Set(recentlySentRef.current));
      }, INVITATION_COOLDOWN_MS),
    );
  }, []);

  // Al salir de la pantalla se cancelan las esperas pendientes.
  useEffect(() => {
    const timers = cooldownTimersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const isInvitationRecentlySent = useCallback(
    (id: string) => recentlySent.has(id),
    [recentlySent],
  );

  // ── Filtros ────────────────────────────────

  // Cada setter cambia un solo filtro y conserva los otros dos (...current).
  const setQuery = useCallback((query: string) => {
    setFilters((current) => ({ ...current, query }));
  }, []);

  const setStatusFilter = useCallback((status: StatusFilter) => {
    setFilters((current) => ({ ...current, status }));
  }, []);

  const setRoleFilter = useCallback((role: RoleFilter) => {
    setFilters((current) => ({ ...current, role }));
  }, []);

  const clearFilters = useCallback(() => setFilters(EMPTY_FILTERS), []);

  const hasActiveFilters =
    filters.query.trim() !== '' || filters.status !== 'all' || filters.role !== 'all';

  // Lista filtrada: un correo aparece si cumple los tres filtros a la vez.
  // useMemo la recalcula solo cuando cambian los correos o los filtros.
  const filteredEntries = useMemo(() => {
    const query = normalizeEmail(filters.query);
    return entries.filter(
      (e) =>
        (query === '' || e.email.includes(query)) &&
        (filters.status === 'all' || e.status === filters.status) &&
        (filters.role === 'all' || e.role === filters.role),
    );
  }, [entries, filters]);

  const stats = useMemo(() => computeStats(entries), [entries]);

  // ── Acciones ───────────────────────────────

  const isPending = useCallback((id: string) => pendingActions.has(id), [pendingActions]);

  const pendingAction = useCallback(
    (id: string) => pendingActions.get(id) ?? null,
    [pendingActions],
  );

  /** Marca un correo con la acción en curso, o lo desmarca con null. Se crea un
      Map nuevo porque React solo detecta el cambio si el estado es otro objeto. */
  const setPending = useCallback((id: string, action: WhitelistAction | null) => {
    if (action) pendingRef.current.add(id);
    else pendingRef.current.delete(id);
    setPendingActions((current) => {
      const next = new Map(current);
      if (action) next.set(id, action);
      else next.delete(id);
      return next;
    });
  }, []);

  /** Autoriza un correo. Devuelve un resultado para que el modal muestre el error si falla. */
  const addEntry = useCallback(
    async (payload: AddEntryPayload): Promise<ActionResult> => {
      try {
        const { entry, reactivated, invitation } = await whitelistService.addEntry(payload);
        setEntries((current) => upsert(current, entry));
        if (invitation?.sent) markInvitationSent(entry.id);
        const { tone, message } = describeWithInvitation(
          reactivated
            ? `Se restableció el acceso de ${entry.email}.`
            : `${entry.email} fue autorizado correctamente.`,
          invitation,
        );
        showNotice(tone, message);
        return { ok: true };
      } catch (err) {
        return { ok: false, message: toMessage(err) };
      }
    },
    [markInvitationSent, showNotice],
  );

  /**
   * Carga masiva: después recarga la lista en silencio para mostrar los
   * cambios. También recarga si falla, porque los correos enviados antes
   * del error ya quedaron guardados.
   */
  const importEntries = useCallback(
    async (payload: BulkImportPayload): Promise<ActionResult> => {
      try {
        const { tone, message } = describeImport(await whitelistService.importEntries(payload));
        showNotice(tone, message);
        return { ok: true };
      } catch (err) {
        return { ok: false, message: toMessage(err) };
      } finally {
        await load(true);
      }
    },
    [load, showNotice],
  );

  /** Revoca o restablece un acceso, marcando el correo como "en proceso" mientras tanto. */
  const changeAccess = useCallback(
    async (entry: WhitelistEntry, revoke: boolean) => {
      setPending(entry.id, revoke ? 'revoke' : 'restore');
      try {
        if (revoke) {
          const updated = await whitelistService.revokeAccess(entry.id);
          setEntries((current) => upsert(current, updated));
          showNotice('success', `Se revocó el acceso de ${entry.email}. Ya no puede ingresar a ReflexIA.`);
        } else {
          const { entry: updated, invitation } = await whitelistService.restoreAccess(entry.id);
          setEntries((current) => upsert(current, updated));
          if (invitation?.sent) markInvitationSent(entry.id);
          const { tone, message } = describeWithInvitation(
            `Se restableció el acceso de ${entry.email}.`,
            invitation,
          );
          showNotice(tone, message);
        }
      } catch (err) {
        showNotice('error', toMessage(err));
      } finally {
        setPending(entry.id, null);
      }
    },
    [markInvitationSent, setPending, showNotice],
  );

  const revokeAccess = useCallback(
    (entry: WhitelistEntry) => changeAccess(entry, true),
    [changeAccess],
  );

  const restoreAccess = useCallback(
    (entry: WhitelistEntry) => changeAccess(entry, false),
    [changeAccess],
  );

  /**
   * Reenvía la invitación por correo. Si salió, queda en espera un minuto.
   * Se ignora si esa fila ya tiene una acción en curso o está en espera (por
   * ejemplo, un doble clic). Si el servidor responde que la cuenta ya creó su
   * contraseña, se actualiza la lista para quitar la invitación pendiente.
   * Si el correo no salió (503), no hay espera: se puede reintentar.
   */
  const resendInvitation = useCallback(
    async (entry: WhitelistEntry) => {
      if (pendingRef.current.has(entry.id) || recentlySentRef.current.has(entry.id)) return;

      setPending(entry.id, 'resend');
      try {
        showNotice('success', await whitelistService.resendInvitation(entry.id));
        markInvitationSent(entry.id);
      } catch (err) {
        if (err instanceof ApiError && err.code === 'cuenta_activada') {
          setEntries((current) => upsert(current, { ...entry, accountActivated: true }));
        }
        showNotice('error', toMessage(err));
      } finally {
        setPending(entry.id, null);
      }
    },
    [markInvitationSent, setPending, showNotice],
  );

  /** Elimina definitivamente un correo y lo quita de la lista. */
  const deleteEntry = useCallback(
    async (entry: WhitelistEntry) => {
      if (user && normalizeEmail(user.email) === entry.email) {
        showNotice('error', 'No puedes eliminar tu propia cuenta. Pídeselo a otro administrador.');
        return;
      }

      setPending(entry.id, 'delete');
      try {
        await whitelistService.deleteEntry(entry.id);
        setEntries((current) => current.filter((e) => e.id !== entry.id));
        showNotice('success', `Se eliminó definitivamente ${entry.email} y toda su información.`);
      } catch (err) {
        // Si otro administrador ya lo había eliminado, también se quita de la lista.
        if (err instanceof WhitelistError && err.code === 'not-found') {
          setEntries((current) => current.filter((e) => e.id !== entry.id));
        }
        showNotice('error', toMessage(err));
      } finally {
        setPending(entry.id, null);
      }
    },
    [user, setPending, showNotice],
  );

  return {
    entries,
    filteredEntries,
    stats,
    isLoading,
    error,
    retry,
    filters,
    setQuery,
    setStatusFilter,
    setRoleFilter,
    clearFilters,
    hasActiveFilters,
    isPending,
    pendingAction,
    addEntry,
    importEntries,
    revokeAccess,
    restoreAccess,
    resendInvitation,
    isInvitationRecentlySent,
    deleteEntry,
    notice,
    dismissNotice,
  };
}
