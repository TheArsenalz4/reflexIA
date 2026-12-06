import { useState, type FormEvent } from 'react'
import { CircleCheck, KeyRound } from 'lucide-react'

import Button from '../../components/Button'
import FormAlert from './components/FormAlert'
import PasswordInput from './components/PasswordInput'
import { PASSWORD_RULES } from './hooks/passwordForm'
import { useChangePassword } from './hooks/useChangePassword'

/* ------------------------------------------------
   ChangePasswordView — cambiar la contraseña (HU-08)

   Página dentro del panel de cada rol:
   /admin/cambiar-contrasena, /docente/cambiar-contrasena
   y /estudiante/cambiar-contrasena. Se llega desde la
   cabecera del layout.

   Al cambiarla, el servidor cierra las sesiones en los
   otros equipos; en este se sigue con el token nuevo
   (lo guarda el servicio).
   ------------------------------------------------ */

export default function ChangePasswordView() {
  const { status, error, successMessage, submit, reset } = useChangePassword()
  // Campos controlados: React guarda lo que la persona escribe.
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')

  const isSubmitting = status === 'submitting'

  /** Al escribir de nuevo después de un cambio exitoso, se quita el aviso. */
  function editField(setter: (value: string) => void) {
    return (value: string) => {
      if (status === 'success') reset()
      setter(value)
    }
  }

  /**
   * Envía el formulario. Si la contraseña cambió, vacía los campos para no
   * dejar contraseñas a la vista.
   */
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const changed = await submit(currentPassword, newPassword, confirmation)
    if (!changed) return
    setCurrentPassword('')
    setNewPassword('')
    setConfirmation('')
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      {/* ---- Encabezado ---- */}
      <header>
        <h1 className="mb-2 font-heading text-2xl font-bold text-texto md:text-3xl">
          Cambiar contraseña
        </h1>
        <p className="max-w-2xl text-texto/70">
          Al cambiarla, se cierra tu sesión en los otros equipos donde hayas entrado. En este
          sigues conectado.
        </p>
      </header>

      <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-3 text-primary">
            <KeyRound size={22} aria-hidden="true" />
          </div>
          <p className="text-base text-texto/70">Escribe tu contraseña actual y elige una nueva.</p>
        </div>

        {status === 'success' && (
          <p
            role="status"
            className="mb-6 flex items-start gap-2 rounded-lg border border-accent-ia/30 bg-accent-ia/5 p-3 text-base text-texto"
          >
            <CircleCheck size={18} className="mt-0.5 shrink-0 text-accent-ia" aria-hidden="true" />
            {successMessage}
          </p>
        )}

        <form className="space-y-5" onSubmit={handleSubmit} noValidate>
          <PasswordInput
            id="current-password"
            label="Contraseña actual"
            value={currentPassword}
            onChange={editField(setCurrentPassword)}
            autoComplete="current-password"
            invalid={error?.code === 'wrong-current-password'}
            disabled={isSubmitting}
          />

          <div>
            <PasswordInput
              id="new-password"
              label="Contraseña nueva"
              value={newPassword}
              onChange={editField(setNewPassword)}
              autoComplete="new-password"
              describedBy="change-password-rules"
              invalid={error?.code === 'invalid-password'}
              disabled={isSubmitting}
            />
            <p id="change-password-rules" className="mt-2 text-sm leading-relaxed text-texto/65">
              {PASSWORD_RULES}
            </p>
          </div>

          <PasswordInput
            id="new-password-confirmation"
            label="Repite la contraseña nueva"
            value={confirmation}
            onChange={editField(setConfirmation)}
            autoComplete="new-password"
            disabled={isSubmitting}
          />

          {error && <FormAlert error={error} />}

          <Button type="submit" size="lg" isLoading={isSubmitting} className="w-full sm:w-auto">
            Cambiar contraseña
          </Button>
        </form>
      </section>
    </div>
  )
}
