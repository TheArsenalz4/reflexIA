import { useState, type FormEvent } from 'react'
import { MailCheck, MailQuestion, Send } from 'lucide-react'

import Button from '../../components/Button'
import { INSTITUTIONAL_DOMAIN } from '../../models/whitelist'
import AuthCard from './components/AuthCard'
import FormAlert from './components/FormAlert'
import { useRecoverPassword } from './hooks/useRecoverPassword'

/* ------------------------------------------------
   RecoverPasswordView — /recuperar-contrasena (HU-08)

   Página pública enlazada desde el inicio de sesión
   ("¿Olvidaste tu contraseña?"). La persona escribe su
   correo y el servidor le envía el enlace para crear
   una contraseña nueva. Sirve también a quien nunca
   la creó: le llega de nuevo la invitación.

   El servidor responde siempre lo mismo, exista o no
   el correo, para no revelar quién está autorizado:
   se muestra ese mensaje tal cual.
   ------------------------------------------------ */

export default function RecoverPasswordView() {
  const { status, error, successMessage, submit } = useRecoverPassword()
  // Campo controlado: React guarda lo que la persona escribe.
  const [email, setEmail] = useState('')

  const isSubmitting = status === 'submitting'

  /** Envía el formulario sin recargar la página. */
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit(email)
  }

  return (
    <AuthCard
      icon={<MailQuestion size={24} aria-hidden="true" />}
      backTo="/iniciar-sesion"
      backLabel="Volver a iniciar sesión"
    >
      {status === 'success' ? (
        // Pedido enviado: se muestra el mensaje del servidor y cuánto dura el enlace.
        <div role="status">
          <MailCheck size={32} className="text-accent-ia" aria-hidden="true" />
          <h1 className="mt-3 font-heading text-2xl font-bold text-texto">Revisa tu correo</h1>
          <p className="mt-2 text-base leading-relaxed text-texto/70">{successMessage}</p>
          <p className="mt-4 rounded-xl bg-bg p-4 text-sm leading-relaxed text-texto/70">
            El enlace sirve una sola vez y vence a las 72 horas. Si no llega en unos minutos,
            vuelve a pedirlo desde el inicio de sesión.
          </p>
        </div>
      ) : (
        <>
          <h1 className="font-heading text-2xl font-bold text-texto">Recupera tu contraseña</h1>
          <p className="mt-2 text-base leading-relaxed text-texto/70">
            Escribe tu correo institucional y te enviaremos un enlace para crear una contraseña
            nueva. Si aún no creaste tu contraseña, te llegará de nuevo la invitación.
          </p>

          <form className="mt-7 space-y-5" onSubmit={handleSubmit} noValidate>
            <div>
              <label htmlFor="recover-email" className="mb-2 block text-base font-medium text-texto">
                Correo institucional
              </label>
              <input
                id="recover-email"
                name="email"
                type="email"
                autoComplete="username"
                inputMode="email"
                maxLength={254}
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={`nombre${INSTITUTIONAL_DOMAIN}`}
                aria-invalid={error?.code === 'invalid-email'}
                disabled={isSubmitting}
                className="min-h-12 w-full rounded-lg border border-border bg-surface px-4 py-3 text-base text-texto placeholder:text-texto/40 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
              />
            </div>

            {error && <FormAlert error={error} />}

            <Button
              type="submit"
              size="lg"
              fullWidth
              isLoading={isSubmitting}
              icon={!isSubmitting ? <Send size={18} /> : undefined}
            >
              Enviar enlace
            </Button>
          </form>
        </>
      )}
    </AuthCard>
  )
}
