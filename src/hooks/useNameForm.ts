/**
 * @module hooks/useNameForm
 *
 * Lógica del formulario para guardar o corregir el nombre de la persona con
 * sesión. Lo usan el modal de bienvenida (obligatorio la primera vez, en los
 * tres roles) y la página "Mi cuenta".
 *
 * El formulario pide el nombre y el apellido en dos campos, ambos
 * obligatorios. El backend guarda una sola línea: se unen con un espacio
 * ("Ana" + "Pérez Soto" → "Ana Pérez Soto").
 *
 * Guarda a través de `updateName` del `AuthContext`, así el nombre nuevo se
 * ve de inmediato en toda la app.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

import { NAME_MAX_LENGTH, NAME_UNAVAILABLE_MESSAGE, UserNameError } from '../services/authService'
import { useAuth } from './useAuth'

/**
 * Estado del envío:
 * - `idle`: aún no se envía (o se editó después de guardar).
 * - `submitting`: esperando la respuesta del servidor.
 * - `success`: el nombre quedó guardado.
 * - `error`: no se guardó; `error` explica por qué.
 */
export type NameFormStatus = 'idle' | 'submitting' | 'success' | 'error'

/** Campo al que apunta un error (null si es del nombre completo o del servidor). */
export type NameField = 'firstName' | 'lastName' | null

/** Error para mostrar en el formulario. */
export interface NameFormError {
  message: string
  field: NameField
}

/** Mensaje si falta el nombre. */
export const FIRST_NAME_REQUIRED_MESSAGE = 'Escribe tu nombre.'

/** Mensaje si falta el apellido. */
export const LAST_NAME_REQUIRED_MESSAGE = 'Escribe tu apellido.'

/** Mensaje si el nombre y el apellido juntos pasan el largo máximo. */
export const FULL_NAME_TOO_LONG_MESSAGE = `Tu nombre y apellido juntos pueden tener hasta ${NAME_MAX_LENGTH} caracteres.`

/** Estado y acciones expuestos por el hook. */
export interface UseNameFormReturn {
  status: NameFormStatus
  /** Error para mostrar (null si no hay). */
  error: NameFormError | null
  /** Guarda el nombre y el apellido como una sola línea. Devuelve true si quedó guardado. */
  submit: (firstName: string, lastName: string) => Promise<boolean>
  /** Vuelve al estado inicial (por ejemplo, al editar después de guardar). */
  reset: () => void
}

/**
 * Une el nombre y el apellido en la línea que guarda el backend. Recorta los
 * extremos y deja un solo espacio entre las palabras.
 */
export function joinFullName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim().replace(/\s+/g, ' ')
}

/**
 * Divide la línea guardada para llenar los dos campos al editar: el nombre es
 * la primera palabra y el apellido, el resto. Al volver a unirlos se obtiene
 * la misma línea, así que no cambia nada si la persona no los toca.
 */
export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const [firstName = '', ...rest] = fullName.trim().split(/\s+/)
  return { firstName, lastName: rest.join(' ') }
}

/** Revisa los campos antes de llamar a la API. Devuelve el error o null. */
function checkFields(firstName: string, lastName: string): NameFormError | null {
  if (firstName.trim() === '') return { message: FIRST_NAME_REQUIRED_MESSAGE, field: 'firstName' }
  if (lastName.trim() === '') return { message: LAST_NAME_REQUIRED_MESSAGE, field: 'lastName' }
  if (joinFullName(firstName, lastName).length > NAME_MAX_LENGTH) {
    return { message: FULL_NAME_TOO_LONG_MESSAGE, field: null }
  }
  return null
}

/** Hook del formulario del nombre. */
export function useNameForm(): UseNameFormReturn {
  const { updateName } = useAuth()
  const [status, setStatus] = useState<NameFormStatus>('idle')
  const [error, setError] = useState<NameFormError | null>(null)

  // Evita actualizar el estado si el formulario desapareció antes de la respuesta
  // (el modal se cierra solo apenas la sesión tiene nombre).
  const isMounted = useRef(true)
  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])

  const submit = useCallback(
    async (firstName: string, lastName: string) => {
      if (status === 'submitting') return false

      const problem = checkFields(firstName, lastName)
      if (problem) {
        setError(problem)
        setStatus('error')
        return false
      }

      setStatus('submitting')
      setError(null)
      try {
        await updateName(joinFullName(firstName, lastName))
        if (isMounted.current) setStatus('success')
        return true
      } catch (err) {
        if (!isMounted.current) return false
        const message = err instanceof UserNameError ? err.message : NAME_UNAVAILABLE_MESSAGE
        setError({ message, field: null })
        setStatus('error')
        return false
      }
    },
    [status, updateName],
  )

  const reset = useCallback(() => {
    setStatus('idle')
    setError(null)
  }, [])

  return { status, error, submit, reset }
}
