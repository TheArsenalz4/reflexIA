import { createPortal } from 'react-dom'
import { CircleAlert, CircleCheck, X } from 'lucide-react'

import type { WhitelistNotice } from '../hooks/useWhitelist'
import { useAutoDismiss } from '../hooks/useAutoDismiss'

/* ------------------------------------------------
   ActionNotice — HU-01 / RF-01
   Toast con el resultado de una acción de la
   whitelist (autorizar, carga masiva, revocar,
   restablecer, reenviar invitación, eliminar).

   Queda fijo abajo de la pantalla (a la derecha en
   escritorio, a todo el ancho en celular), así se ve
   aunque la tabla esté desplazada.
   - Éxito: se oculta solo a los 6 segundos; el tiempo
     se pausa con el cursor o el foco encima.
   - Error: queda hasta cerrarlo con la X, para que
     no se pierda (por ejemplo, un 409 o 503 al
     reenviar, o una invitación que no salió).

   Se dibuja en un portal sobre <body>, igual que el
   Modal, para que ningún contenedor lo recorte.
   ------------------------------------------------ */

interface ActionNoticeProps {
  /** Aviso a mostrar (null = no se muestra nada). */
  notice: WhitelistNotice | null
  /** Oculta el aviso: botón X o fin del tiempo. */
  onDismiss: () => void
}

export default function ActionNotice({ notice, onDismiss }: ActionNoticeProps) {
  const { pause, resume } = useAutoDismiss(
    notice?.id ?? null,
    notice?.tone === 'success',
    onDismiss,
  )

  const isError = notice?.tone === 'error'

  /** El aviso en sí: ícono, mensaje y botón para cerrarlo. */
  const card = notice && (
    <div
      key={notice.id}
      onMouseEnter={pause}
      onMouseLeave={resume}
      onFocus={pause}
      onBlur={resume}
      className={`pointer-events-auto flex w-full items-start gap-3 rounded-xl border bg-surface p-4 shadow-lg sm:w-[28rem] ${
        isError ? 'border-border' : 'border-primary/30'
      }`}
    >
      {isError ? (
        <CircleAlert size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
      ) : (
        <CircleCheck size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
      )}
      <p className="flex-1 text-sm text-texto md:text-base">{notice.message}</p>
      <button
        type="button"
        onClick={onDismiss}
        className="shrink-0 rounded-lg p-1 text-texto/60 transition-colors hover:bg-bg hover:text-texto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        aria-label="Cerrar aviso"
      >
        <X size={18} />
      </button>
    </div>
  )

  /* Las dos regiones existen siempre para que los lectores de pantalla
     anuncien el cambio: el éxito con calma (status) y el error de inmediato (alert). */
  return createPortal(
    <div className="pointer-events-none fixed inset-x-4 bottom-4 z-50 sm:inset-x-auto sm:bottom-6 sm:right-6">
      <div role="status" className="flex justify-center sm:justify-end">
        {!isError && card}
      </div>
      <div role="alert" className="flex justify-center sm:justify-end">
        {isError && card}
      </div>
    </div>,
    document.body,
  )
}
