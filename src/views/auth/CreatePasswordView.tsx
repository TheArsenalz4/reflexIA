import { useState, type FormEvent } from 'react'
import { CircleCheck, KeyRound, LogIn, MailQuestion } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import Button from '../../components/Button'
import AuthCard from './components/AuthCard'
import FormAlert from './components/FormAlert'
import PasswordInput from './components/PasswordInput'
import { useCreatePassword } from './hooks/useCreatePassword'

/* ------------------------------------------------
   CreatePasswordView — /crear-contrasena (HU-08)

   Página pública a la que lleva el enlace del correo,
   tanto de la invitación como de la recuperación
   (usan el mismo enlace, con `uid` y `token` en la
   dirección). La persona escribe su contraseña dos
   veces y la guarda.

   Crear la contraseña no inicia sesión: al terminar,
   se ofrece ir al inicio de sesión. Si el enlace no
   sirve, se ofrece pedir uno nuevo.
   ------------------------------------------------ */

/** Reglas que revisa el servidor, para mostrarlas antes de escribir. */
const PASSWORD_RULES =
  'Usa al menos 8 caracteres. No puede ser una contraseña muy común, solo números ni parecida a tu correo.'

export default function CreatePasswordView() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { status, error, successMessage, isLinkInvalid, submit } = useCreatePassword(
    params.get('uid'),
    params.get('token'),
  )
  // Campos controlados: React guarda lo que la persona escribe.
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')

  const isSubmitting = status === 'submitting'

  /** Envía el formulario sin recargar la página. */
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit(password, confirmation)
  }

  // La contraseña quedó guardada: se ofrece entrar.
  if (status === 'success') {
    return (
      <AuthCard icon={<KeyRound size={24} aria-hidden="true" />} backTo="/" backLabel="Volver al inicio">
        <div role="status">
          <CircleCheck size={32} className="text-accent-ia" aria-hidden="true" />
          <h1 className="mt-3 font-heading text-2xl font-bold text-texto">Contraseña guardada</h1>
          <p className="mt-2 text-base leading-relaxed text-texto/70">{successMessage}</p>
        </div>
        <Button
          size="lg"
          fullWidth
          className="mt-7"
          icon={<LogIn size={18} />}
          onClick={() => navigate('/iniciar-sesion')}
        >
          Iniciar sesión
        </Button>
      </AuthCard>
    )
  }

  // El enlace no sirve (incompleto, usado o vencido): se ofrece pedir otro.
  if (isLinkInvalid && error) {
    return (
      <AuthCard icon={<KeyRound size={24} aria-hidden="true" />} backTo="/iniciar-sesion" backLabel="Volver a iniciar sesión">
        <h1 className="font-heading text-2xl font-bold text-texto">El enlace ya no sirve</h1>
        <p className="mt-2 text-base leading-relaxed text-texto/70">
          Los enlaces para crear la contraseña sirven una sola vez y vencen a las 72 horas.
        </p>
        <div className="mt-5">
          <FormAlert error={error} />
        </div>
        <Button
          size="lg"
          fullWidth
          className="mt-7"
          icon={<MailQuestion size={18} />}
          onClick={() => navigate('/recuperar-contrasena')}
        >
          Pedir un enlace nuevo
        </Button>
      </AuthCard>
    )
  }

  return (
    <AuthCard icon={<KeyRound size={24} aria-hidden="true" />} backTo="/" backLabel="Volver al inicio">
      <h1 className="font-heading text-2xl font-bold text-texto">Crea tu contraseña</h1>
      <p className="mt-2 text-base leading-relaxed text-texto/70">
        Es la contraseña con la que entrarás a ReflexIA junto con tu correo institucional.
      </p>

      <form className="mt-7 space-y-5" onSubmit={handleSubmit} noValidate>
        <div>
          <PasswordInput
            id="new-password"
            label="Contraseña nueva"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            describedBy="password-rules"
            invalid={error?.code === 'invalid-password'}
            disabled={isSubmitting}
          />
          <p id="password-rules" className="mt-2 text-sm leading-relaxed text-texto/65">
            {PASSWORD_RULES}
          </p>
        </div>

        <PasswordInput
          id="password-confirmation"
          label="Repite la contraseña"
          value={confirmation}
          onChange={setConfirmation}
          autoComplete="new-password"
          disabled={isSubmitting}
        />

        {error && <FormAlert error={error} />}

        <Button type="submit" size="lg" fullWidth isLoading={isSubmitting}>
          Guardar contraseña
        </Button>
      </form>
    </AuthCard>
  )
}
