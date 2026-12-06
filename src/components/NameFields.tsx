import type { NameFormError } from '../hooks/useNameForm'

/* ------------------------------------------------
   NameFields — campos "Nombre" y "Apellido"

   Los usan el modal de bienvenida y la página "Mi
   cuenta". Ambos son obligatorios; el hook
   useNameForm los une en una sola línea al guardar.
   En pantallas anchas quedan lado a lado.

   Si el error apunta a un campo, ese campo se marca
   y queda descrito por el mensaje (aria-describedby).
   ------------------------------------------------ */

interface NameFieldsProps {
  /** Prefijo de los id, para no repetirlos si hay dos formularios en pantalla. */
  idPrefix: string
  firstName: string
  lastName: string
  onFirstNameChange: (value: string) => void
  onLastNameChange: (value: string) => void
  error: NameFormError | null
  disabled?: boolean
  /** true pone el cursor en "Nombre" al aparecer (por ejemplo, en un modal). */
  autoFocus?: boolean
}

/** Clases de los campos de texto (mismo estilo que el inicio de sesión). */
const INPUT_CLASS =
  'min-h-12 w-full rounded-lg border border-border bg-surface px-4 py-3 text-base text-texto focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60'

/** Dos campos de texto, nombre y apellido, con el error debajo. */
export default function NameFields({
  idPrefix,
  firstName,
  lastName,
  onFirstNameChange,
  onLastNameChange,
  error,
  disabled = false,
  autoFocus = false,
}: NameFieldsProps) {
  const errorId = `${idPrefix}-name-error`
  // El error de un campo describe solo ese campo; uno general, a ambos.
  const describes = (field: 'firstName' | 'lastName') =>
    error && (error.field === field || error.field === null) ? errorId : undefined

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-first-name`} className="mb-2 block text-base font-medium text-texto">
            Nombre
          </label>
          <input
            id={`${idPrefix}-first-name`}
            name="given-name"
            type="text"
            autoComplete="given-name"
            autoFocus={autoFocus}
            required
            value={firstName}
            onChange={(event) => onFirstNameChange(event.target.value)}
            aria-invalid={error?.field === 'firstName'}
            aria-describedby={describes('firstName')}
            disabled={disabled}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-last-name`} className="mb-2 block text-base font-medium text-texto">
            Apellido
          </label>
          <input
            id={`${idPrefix}-last-name`}
            name="family-name"
            type="text"
            autoComplete="family-name"
            required
            value={lastName}
            onChange={(event) => onLastNameChange(event.target.value)}
            aria-invalid={error?.field === 'lastName'}
            aria-describedby={describes('lastName')}
            disabled={disabled}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-base text-texto"
        >
          {error.message}
        </p>
      )}
    </div>
  )
}
