import { useState, type FormEvent } from 'react'

import Button from './Button'
import Modal from './Modal'
import NameFields from './NameFields'
import { useAuth } from '../hooks/useAuth'
import { useNameForm } from '../hooks/useNameForm'

/* ------------------------------------------------
   WelcomeNameModal — nombre obligatorio al entrar

   La primera vez que alguien entra sin nombre (recién
   creó su contraseña, o su cuenta es anterior a este
   paso), se le pide su nombre y apellido. No se puede
   cerrar sin guardarlo: el modal desaparece solo
   cuando la sesión ya tiene nombre. Pide nombre y
   apellido por separado; se guardan en una línea.

   Lo muestran los tres layouts (estudiante, profesor
   guía y administrador). El nombre se corrige después
   en "Mi cuenta".
   ------------------------------------------------ */

/** Id del formulario, para que el botón del pie lo envíe. */
const FORM_ID = 'welcome-name-form'

export default function WelcomeNameModal() {
  const { user, status: sessionStatus } = useAuth()
  const { status, error, submit } = useNameForm()
  // Campos controlados: React guarda lo que la persona escribe.
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')

  // Solo se pide a una sesión abierta que aún no tiene nombre.
  const isOpen = sessionStatus === 'authenticated' && user !== null && user.name.trim() === ''

  /** Envía el formulario sin recargar la página. */
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit(firstName, lastName)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => undefined}
      dismissible={false}
      title="Te damos la bienvenida a ReflexIA"
      size="md"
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

        <NameFields
          idPrefix="welcome"
          firstName={firstName}
          lastName={lastName}
          onFirstNameChange={setFirstName}
          onLastNameChange={setLastName}
          error={error}
          disabled={status === 'submitting'}
          autoFocus
        />
      </form>
    </Modal>
  )
}
