import { type FormEvent, useState } from 'react'
import { TriangleAlert, Trash2 } from 'lucide-react'

import Button from '../../../components/Button'
import Modal from '../../../components/Modal'
import { ROLE_LABELS, type WhitelistEntry } from '../../../models/whitelist'
import { normalizeEmail } from '../../../utils/institutionalEmail'
import { fieldClassName, labelClassName } from './fieldStyles'

/* ------------------------------------------------
   DeleteAccessModal — HU-01 / RF-01, CAM-24
   Confirma la eliminación definitiva en dos pasos:
   1. Advierte que no se puede deshacer y qué se borra.
   2. Pide escribir el correo exacto; el botón queda
      desactivado hasta que coincida.
   A diferencia de "Revocar", no deja registro: por
   eso se recomienda revocar si hay dudas.
   Sin variante "danger": el rojo es solo semántico
   de desempeño (AI_GUIDELINES §4).
   ------------------------------------------------ */

interface DeleteAccessModalProps {
  /** Entrada a eliminar; el modal se muestra mientras no sea null. */
  entry: WhitelistEntry | null
  onCancel: () => void
  onConfirm: (entry: WhitelistEntry) => void
}

/** Id del formulario: el botón de confirmar está en el pie, fuera del <form>. */
const FORM_ID = 'delete-access-form'

export default function DeleteAccessModal({ entry, onCancel, onConfirm }: DeleteAccessModalProps) {
  // Lo que escribe el administrador para confirmar.
  const [typedEmail, setTypedEmail] = useState('')

  const matches = entry !== null && normalizeEmail(typedEmail) === entry.email

  /** Limpia el campo y cierra, para que la próxima vez empiece vacío. */
  function handleCancel() {
    setTypedEmail('')
    onCancel()
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!entry || !matches) return
    setTypedEmail('')
    onConfirm(entry)
  }

  return (
    <Modal
      isOpen={entry !== null}
      onClose={handleCancel}
      title="Eliminar definitivamente"
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={handleCancel}>
            Cancelar
          </Button>
          <Button type="submit" form={FORM_ID} icon={<Trash2 size={18} />} disabled={!matches}>
            Eliminar definitivamente
          </Button>
        </>
      }
    >
      {entry && (
        <form id={FORM_ID} onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-border bg-bg p-3">
            <TriangleAlert size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            <div className="space-y-2 text-texto">
              <p>
                Se eliminará <span className="break-all font-medium">{entry.email}</span>
                <span className="text-texto/70"> ({ROLE_LABELS[entry.role]})</span>.{' '}
                <strong className="font-medium">Esta acción no se puede deshacer.</strong>
              </p>
              <p className="text-sm text-texto/80">
                También se borran su cuenta, sus intentos del marco teórico, sus reflexiones con
                la retroalimentación recibida y sus notas. Las innovaciones que haya publicado se
                conservan, sin autor.
              </p>
              <p className="text-sm text-texto/70">
                Si solo quieres impedir que ingrese, usa <strong className="font-medium">Revocar</strong>:
                conserva su información y deja registro de que estuvo en la asignatura.
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="delete-confirm-email" className={labelClassName}>
              Para confirmar, escribe el correo <span className="break-all">{entry.email}</span>
            </label>
            <input
              id="delete-confirm-email"
              type="email"
              autoComplete="off"
              spellCheck={false}
              value={typedEmail}
              onChange={(event) => setTypedEmail(event.target.value)}
              className={`${fieldClassName} min-h-11`}
            />
          </div>
        </form>
      )}
    </Modal>
  )
}
