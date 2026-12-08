import {
  Check,
  Clock,
  GraduationCap,
  MailPlus,
  Presentation,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserX,
} from 'lucide-react'

import Button from '../../../components/Button'
import Table, { type Column } from '../../../components/Table'
import {
  ROLE_LABELS,
  STATUS_LABELS,
  type WhitelistEntry,
  type WhitelistRole,
  type WhitelistStatus,
} from '../../../models/whitelist'
import type { WhitelistAction } from '../hooks/useWhitelist'

/* ------------------------------------------------
   WhitelistTable — HU-01 / RF-01
   Correos autorizados con su perfil, estado y
   acciones para revocar, restablecer o eliminar
   definitivamente el acceso (CAM-24).
   Los correos activos que aún no crean su contraseña
   muestran "Invitación pendiente" y el botón para
   reenviar la invitación por correo. Después de
   enviarla, el botón dice "Invitación enviada" y queda
   desactivado un minuto, para no gastar el cupo de
   correos con varios clics.
   Usa la tabla global (tarjetas en móvil).
   ------------------------------------------------ */

interface WhitelistTableProps {
  /** Correos ya filtrados. */
  entries: WhitelistEntry[]
  isLoading: boolean
  /** Texto cuando no hay filas. */
  emptyMessage: string
  /** Acción en curso sobre un correo: su botón muestra carga y los demás se desactivan. */
  pendingAction: (id: string) => WhitelistAction | null
  /** Abre la confirmación para revocar. */
  onRevoke: (entry: WhitelistEntry) => void
  /** Restablece el acceso directamente (no necesita confirmación). */
  onRestore: (entry: WhitelistEntry) => void
  /** Abre la confirmación para eliminar definitivamente. */
  onDelete: (entry: WhitelistEntry) => void
  /** Reenvía la invitación por correo (no necesita confirmación). */
  onResendInvitation: (entry: WhitelistEntry) => void
  /** Si la invitación del correo se envió hace menos de un minuto (botón en espera). */
  isInvitationRecentlySent: (id: string) => boolean
}

/** Formato de fecha en español de Chile (e.g. "5 oct 2026"). */
const dateFormatter = new Intl.DateTimeFormat('es-CL', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso))
}

/** Perfil del correo con su ícono. */
function RoleBadge({ role }: { role: WhitelistRole }) {
  const Icon =
    role === 'student' ? GraduationCap : role === 'teacher' ? Presentation : ShieldCheck
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-texto">
      <Icon size={16} className="text-primary" aria-hidden="true" />
      {ROLE_LABELS[role]}
    </span>
  )
}

/** Si el correo está activo pero aún no crea su contraseña. */
function hasPendingInvitation(entry: WhitelistEntry): boolean {
  return entry.status === 'active' && entry.accountActivated === false
}

/* El estado se distingue por texto y forma (punto lleno o vacío), no solo por color. */
function StatusBadge({
  status,
  revokedAt,
  pendingInvitation,
}: {
  status: WhitelistStatus
  revokedAt: string | null
  pendingInvitation: boolean
}) {
  const isActive = status === 'active'
  return (
    <span className="inline-flex flex-col items-end gap-0.5 md:items-start">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
          isActive
            ? 'bg-primary/10 text-primary'
            : 'border border-border bg-bg text-texto/70'
        }`}
      >
        <span
          className={`h-2 w-2 rounded-full ${
            isActive ? 'bg-primary' : 'border-2 border-texto/50'
          }`}
          aria-hidden="true"
        />
        {STATUS_LABELS[status]}
      </span>
      {!isActive && revokedAt && (
        <span className="text-xs text-texto/60">desde {formatDate(revokedAt)}</span>
      )}
      {/* Autorizado, pero todavía no crea su contraseña: no puede entrar aún. */}
      {pendingInvitation && (
        <span className="inline-flex items-center gap-1 text-xs text-texto/70">
          <Clock size={13} className="shrink-0 text-secondary" aria-hidden="true" />
          Invitación pendiente
        </span>
      )}
    </span>
  )
}

export default function WhitelistTable({
  entries,
  isLoading,
  emptyMessage,
  pendingAction,
  onRevoke,
  onRestore,
  onDelete,
  onResendInvitation,
  isInvitationRecentlySent,
}: WhitelistTableProps) {
  const columns: Column<WhitelistEntry>[] = [
    {
      key: 'email',
      label: 'Correo',
      render: (_, row) => (
        <span className="break-all font-medium text-texto">{row.email}</span>
      ),
    },
    {
      key: 'role',
      label: 'Perfil',
      render: (_, row) => <RoleBadge role={row.role} />,
    },
    {
      key: 'status',
      label: 'Estado',
      render: (_, row) => (
        <StatusBadge
          status={row.status}
          revokedAt={row.revokedAt}
          pendingInvitation={hasPendingInvitation(row)}
        />
      ),
    },
    {
      key: 'addedAt',
      label: 'Autorizado el',
      render: (_, row) => (
        <span className="whitespace-nowrap text-texto/70">{formatDate(row.addedAt)}</span>
      ),
    },
    {
      key: 'id',
      label: 'Acciones',
      render: (_, row) => {
        // Mientras una acción está en curso, su botón muestra carga y los demás se desactivan.
        const action = pendingAction(row.id)
        const isBusy = action !== null
        return (
          <div className="flex flex-wrap justify-end gap-2 md:justify-start">
            {hasPendingInvitation(row) &&
              (isInvitationRecentlySent(row.id) ? (
                // Recién enviada: el botón queda en espera un minuto.
                <Button
                  variant="outline"
                  size="sm"
                  icon={<Check size={16} />}
                  disabled
                  aria-label={`Invitación enviada a ${row.email}`}
                >
                  Invitación enviada
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  icon={<MailPlus size={16} />}
                  isLoading={action === 'resend'}
                  disabled={isBusy}
                  onClick={() => onResendInvitation(row)}
                  aria-label={`Reenviar invitación a ${row.email}`}
                >
                  Reenviar invitación
                </Button>
              ))}
            {row.status === 'active' ? (
              <Button
                variant="outline"
                size="sm"
                icon={<UserX size={16} />}
                isLoading={action === 'revoke'}
                disabled={isBusy}
                onClick={() => onRevoke(row)}
                aria-label={`Revocar acceso de ${row.email}`}
              >
                Revocar
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                icon={<RotateCcw size={16} />}
                isLoading={action === 'restore'}
                disabled={isBusy}
                onClick={() => onRestore(row)}
                aria-label={`Restablecer acceso de ${row.email}`}
              >
                Restablecer
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              icon={<Trash2 size={16} />}
              isLoading={action === 'delete'}
              disabled={isBusy}
              onClick={() => onDelete(row)}
              aria-label={`Eliminar definitivamente a ${row.email}`}
            >
              Eliminar
            </Button>
          </div>
        )
      },
    },
  ]

  return (
    <Table
      columns={columns}
      data={entries}
      isLoading={isLoading}
      emptyMessage={emptyMessage}
      rowKey="id"
    />
  )
}
