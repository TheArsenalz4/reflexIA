import { useEffect, useState, type FormEvent } from 'react'
import { CircleCheck, KeyRound, UserRound } from 'lucide-react'

import Button from '../../components/Button'
import { useAuth } from '../../hooks/useAuth'
import { useNameForm } from '../../hooks/useNameForm'
import { NAME_MAX_LENGTH } from '../../services/authService'
import FormAlert from './components/FormAlert'
import PasswordInput from './components/PasswordInput'
import { PASSWORD_RULES } from './hooks/passwordForm'
import { useChangePassword } from './hooks/useChangePassword'

/* ------------------------------------------------
   AccountView — "Mi cuenta" (HU-08)

   Página dentro del panel de cada rol:
   /admin/mi-cuenta, /docente/mi-cuenta y
   /estudiante/mi-cuenta. Se llega desde la cabecera
   del layout. Tiene dos secciones:

   1. Tu nombre: para corregir el nombre que se pidió
      al entrar por primera vez (WelcomeNameModal).
   2. Cambiar contraseña: el servidor cierra las
      sesiones en los otros equipos; en este se sigue
      con el token nuevo (lo guarda el servicio).
   ------------------------------------------------ */

/** Clases de las tarjetas de cada sección. */
const CARD_CLASS = 'rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8'

export default function AccountView() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      {/* ---- Encabezado ---- */}
      <header>
        <h1 className="mb-2 font-heading text-2xl font-bold text-texto md:text-3xl">Mi cuenta</h1>
        <p className="max-w-2xl text-texto/70">
          Corrige tu nombre o cambia la contraseña con la que entras a ReflexIA.
        </p>
      </header>

      <NameSection />
      <PasswordSection />
    </div>
  )
}

/** Sección para corregir el nombre. */
function NameSection() {
  const { user } = useAuth()
  const { status, error, submit, reset } = useNameForm()
  const savedName = user?.name ?? ''
  // Campo controlado, con el nombre actual como valor inicial.
  const [name, setName] = useState(savedName)

  // Si el nombre de la sesión cambia (al guardar aquí o en el modal de
  // bienvenida), el campo muestra el guardado.
  useEffect(() => {
    setName(savedName)
  }, [savedName])

  const isSubmitting = status === 'submitting'
  // Sin cambios (ignorando espacios de los extremos) no hay nada que guardar.
  const isUnchanged = name.trim() === savedName.trim()

  /** Envía el formulario sin recargar la página. */
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit(name)
  }

  return (
    <section aria-labelledby="name-section-title" className={CARD_CLASS}>
      <div className="mb-6 flex items-center gap-3">
        <div className="rounded-xl bg-primary/10 p-3 text-primary">
          <UserRound size={22} aria-hidden="true" />
        </div>
        <div>
          <h2 id="name-section-title" className="font-heading text-lg font-semibold text-texto">
            Tu nombre
          </h2>
          <p className="text-sm text-texto/65">
            Así apareces en ReflexIA. Tu correo, {user?.email}, no se puede cambiar.
          </p>
        </div>
      </div>

      {status === 'success' && (
        <p
          role="status"
          className="mb-6 flex items-start gap-2 rounded-lg border border-accent-ia/30 bg-accent-ia/5 p-3 text-base text-texto"
        >
          <CircleCheck size={18} className="mt-0.5 shrink-0 text-accent-ia" aria-hidden="true" />
          Nombre guardado.
        </p>
      )}

      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor="account-name" className="mb-2 block text-base font-medium text-texto">
            Nombre y apellido
          </label>
          <input
            id="account-name"
            name="name"
            type="text"
            autoComplete="name"
            required
            maxLength={NAME_MAX_LENGTH}
            value={name}
            onChange={(event) => {
              // Al volver a escribir después de guardar, se quita el aviso.
              if (status !== 'idle') reset()
              setName(event.target.value)
            }}
            aria-invalid={error !== null}
            aria-describedby={error ? 'account-name-error' : undefined}
            disabled={isSubmitting}
            className="min-h-12 w-full rounded-lg border border-border bg-surface px-4 py-3 text-base text-texto focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
          />
        </div>

        {error && (
          <p
            id="account-name-error"
            role="alert"
            className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-base text-texto"
          >
            {error}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          isLoading={isSubmitting}
          disabled={isUnchanged}
          className="w-full sm:w-auto"
        >
          Guardar nombre
        </Button>
      </form>
    </section>
  )
}

/** Sección para cambiar la contraseña. */
function PasswordSection() {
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
    <section aria-labelledby="password-section-title" className={CARD_CLASS}>
      <div className="mb-6 flex items-center gap-3">
        <div className="rounded-xl bg-primary/10 p-3 text-primary">
          <KeyRound size={22} aria-hidden="true" />
        </div>
        <div>
          <h2 id="password-section-title" className="font-heading text-lg font-semibold text-texto">
            Cambiar contraseña
          </h2>
          <p className="text-sm text-texto/65">
            Al cambiarla, se cierra tu sesión en los otros equipos. En este sigues conectado.
          </p>
        </div>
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
  )
}
