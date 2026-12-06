import type { PasswordFormError } from '../hooks/passwordForm'

/* ------------------------------------------------
   FormAlert — error de un formulario de contraseña

   Misma caja neutra que el error del inicio de sesión
   (sin rojo: el rojo es solo para el desempeño).
   Si el servidor rechazó la contraseña por varios
   motivos, los muestra en una lista.
   ------------------------------------------------ */

interface FormAlertProps {
  error: PasswordFormError
  /** Id para enlazar el error con el campo (`aria-describedby`). */
  id?: string
}

/** Muestra el mensaje de error, o la lista de motivos si hay más de uno. */
export default function FormAlert({ error, id }: FormAlertProps) {
  const hasManyReasons = error.reasons.length > 1

  return (
    <div
      id={id}
      role="alert"
      className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-base text-texto"
    >
      {hasManyReasons ? (
        <>
          <p>La contraseña no cumple con lo siguiente:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {error.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </>
      ) : (
        <p>{error.message}</p>
      )}
    </div>
  )
}
