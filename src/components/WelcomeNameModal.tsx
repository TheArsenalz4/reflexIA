import { useState, type FormEvent } from 'react'

import Button from './Button'
import Modal from './Modal'
import { useAuth } from '../hooks/useAuth'
import { useNameForm } from '../hooks/useNameForm'
import { NAME_MAX_LENGTH } from '../services/authService'

/* ------------------------------------------------
   WelcomeNameModal — nombre obligatorio al entrar

   La primera vez que alguien entra sin nombre (recién
   creó su contraseña, o su cuenta es anterior a este
   paso), se le pide su nombre y apellido. No se puede
   cerrar sin guardarlo: el modal desaparece solo
   cuando la sesión ya tiene nombre.

   Lo muestran los tres layouts (estudiante, profesor
   guía y administrador). El nombre se corrige después
   en "Mi cuenta".
   ------------------------------------------------ */

/** Id del formulario, para que el botón del pie lo envíe. */
const FORM_ID = 'welcome-name-form'

export default function WelcomeNameModal() {
  const { user, status: sessionStatus } = useAuth()
  const { status, error, submit } = useNameForm()
  // Campo controlado: React guarda lo que la persona escribe.
  const [name, setName] = useState('')

  // Solo se pide a una sesión abierta que aún no tiene nombre.
  const isOpen = sessionStatus === 'authenticated' && user !== null && user.name.trim() === ''

  /** Envía el formulario sin recargar la página. */
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit(name)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => undefined}
      dismissible={false}
      title="Te damos la bienvenida a ReflexIA"
      size="sm"
      footer={
        <Button type="submit" form={FORM_ID} isLoading={status === 'submitting'} className="w-full">
          Guardar nombre
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className="space-y-4">
        <p className="text-base leading-relaxed text-texto/70">
          Antes de empezar, escribe tu nombre y apellido. Así aparecerás en ReflexIA. Si te
          equivocas, puedes corregirlo después en "Mi cuenta".
        </p>

        <div>
          <label htmlFor="welcome-name" className="mb-2 block text-base font-medium text-texto">
            Nombre y apellido
          </label>
          <input
            id="welcome-name"
            name="name"
            type="text"
            autoComplete="name"
            autoFocus
            required
            maxLength={NAME_MAX_LENGTH}
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={error !== null}
            aria-describedby={error ? 'welcome-name-error' : undefined}
            disabled={status === 'submitting'}
            className="min-h-12 w-full rounded-lg border border-border bg-surface px-4 py-3 text-base text-texto focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
          />
        </div>

        {error && (
          <p
            id="welcome-name-error"
            role="alert"
            className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-base text-texto"
          >
            {error}
          </p>
        )}
      </form>
    </Modal>
  )
}
