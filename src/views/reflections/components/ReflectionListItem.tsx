import { Award, CalendarDays, Lightbulb, Sparkles } from 'lucide-react'

import type { Reflection } from '../../../models/reflection'
import { formatDateTime } from '../../../utils/formatDateTime'
import ReviewStatusBadge from './ReviewStatusBadge'
import { getStudentLabel } from './studentLabel'

/* ------------------------------------------------
   ReflectionListItem — HU-02 / RF-02

   Una reflexión en la lista del profesor: nombre y correo
   del estudiante, estado de la revisión, taller, intento,
   fecha de envío, cantidad de impulsos y nota real/sugerida.

   Es un botón que abre el detalle. La reflexión abierta
   se marca con aria-current y con borde azul, no solo
   con color. No tiene estado propio: todo llega por props.
   ------------------------------------------------ */

interface ReflectionListItemProps {
  reflection: Reflection
  /** true si es la reflexión abierta en el detalle. */
  isSelected: boolean
  onSelect: (reflectionId: string) => void
}

export default function ReflectionListItem({
  reflection,
  isSelected,
  onSelect,
}: ReflectionListItemProps) {
  const hintCount = reflection.review.hints.length
  const assignedGrade = reflection.review.assignedGrade
  const suggestedGrade = reflection.aiFeedback?.suggestedGrade ?? null

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(reflection.id)}
        aria-current={isSelected ? 'true' : undefined}
        className={`w-full rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
          isSelected
            ? 'border-primary bg-primary/5'
            : 'border-border bg-surface hover:border-primary/40'
        }`}
      >
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-heading text-base font-semibold text-texto">
            {getStudentLabel(reflection)}
          </span>
          <ReviewStatusBadge status={reflection.review.status} />
        </span>

        {/* El correo solo se repite si arriba ya se mostró el nombre. */}
        {reflection.studentName !== null && (
          <span className="mt-0.5 block break-all text-xs text-texto/60">
            {reflection.studentEmail}
          </span>
        )}

        <span className="mt-1 block text-sm text-texto/70">
          Taller {reflection.workshopNumber}
        </span>

        <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-texto/70">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays size={14} aria-hidden="true" />
            {formatDateTime(reflection.submittedAt)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lightbulb size={14} aria-hidden="true" />
            {hintCount} {hintCount === 1 ? 'impulso' : 'impulsos'}
          </span>
          {assignedGrade !== null ? (
            <span className="inline-flex items-center gap-1 font-medium text-primary">
              <Award size={14} aria-hidden="true" />
              Nota real: {assignedGrade.toFixed(1)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-accent-ia/90">
              <Sparkles size={13} aria-hidden="true" />
              {suggestedGrade !== null ? `Sugerida: ${suggestedGrade.toFixed(1)} (Pendiente)` : 'Sin calificar'}
            </span>
          )}
        </span>
      </button>
    </li>
  )
}
