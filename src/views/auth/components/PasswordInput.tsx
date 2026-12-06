import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

import Button from '../../../components/Button'

/* ------------------------------------------------
   PasswordInput — campo de contraseña con botón
   para mostrarla u ocultarla

   Mismo estilo que los campos del inicio de sesión.
   Lo usan el login y las páginas para crear y cambiar
   la contraseña. Mostrarla ayuda a no equivocarse al
   escribirla en un celular. El texto no se recorta:
   un espacio es parte de la contraseña.
   ------------------------------------------------ */

interface PasswordInputProps {
  id: string
  /** Nombre del campo en el formulario (ayuda a los gestores de contraseñas). */
  name?: string
  label: string
  value: string
  onChange: (value: string) => void
  /** `new-password` al crearla; `current-password` para la actual. */
  autoComplete: 'new-password' | 'current-password'
  /** Id de un texto de ayuda o de error que describe el campo. */
  describedBy?: string
  invalid?: boolean
  disabled?: boolean
}

/** Campo de contraseña con su etiqueta y el botón para verla. */
export default function PasswordInput({
  id,
  name,
  label,
  value,
  onChange,
  autoComplete,
  describedBy,
  invalid = false,
  disabled = false,
}: PasswordInputProps) {
  // true muestra la contraseña como texto.
  const [isVisible, setIsVisible] = useState(false)

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-base font-medium text-texto">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={isVisible ? 'text' : 'password'}
          autoComplete={autoComplete}
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby={describedBy}
          aria-invalid={invalid}
          disabled={disabled}
          className="min-h-12 w-full rounded-lg border border-border bg-surface py-3 pl-4 pr-14 text-base text-texto focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setIsVisible((visible) => !visible)}
          aria-label={isVisible ? `Ocultar ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`}
          aria-pressed={isVisible}
          disabled={disabled}
          className="absolute right-1 top-1/2 min-h-10 min-w-10 -translate-y-1/2 text-texto/60"
        >
          {isVisible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </Button>
      </div>
    </div>
  )
}
