import { CheckCircle2, XCircle } from 'lucide-react'

import { UNLOCK_GRADE, type WorkshopResult } from '../../../models/criticalIncident'
import { getWorkshopQuestions } from '../data/workshopForms'
import { formatGrade } from '../../../utils/formatGrade'

/* ------------------------------------------------
   WorkshopResultBanner — resultado del taller (RF-03)
   Muestra la nota que validó el docente, su comentario,
   las orientaciones y las observaciones de la nota. El
   siguiente taller se abre con 4,0 (`UNLOCK_GRADE`). El
   resultado se indica con ícono y texto, no solo con
   color. El rojo es el color semántico de desempeño
   reprobatorio (AI_GUIDELINES §4).
   ------------------------------------------------ */

interface WorkshopResultBannerProps {
  workshopId: string
  result: WorkshopResult
  /** Si existe un taller siguiente al que continuar. */
  hasNext: boolean
}

/** Qué puede hacer el estudiante con esta nota. */
function nextStepMessage(grade: number, hasNext: boolean): string {
  if (grade >= UNLOCK_GRADE) {
    return hasNext ? 'Ya puedes continuar con el siguiente taller.' : 'Completaste el último taller.'
  }
  const improve = 'Revisa los comentarios, mejora tu trabajo y vuelve a enviarlo.'
  return hasNext
    ? `El siguiente taller se abre con un ${formatGrade(UNLOCK_GRADE)} o más. ${improve}`
    : improve
}

export default function WorkshopResultBanner({
  workshopId,
  result,
  hasNext,
}: WorkshopResultBannerProps) {
  const isApproved = result.outcome === 'approved'
  const titles = new Map(getWorkshopQuestions(workshopId).map((q) => [q.key, q.title]))

  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-xl border p-4 ${
        isApproved
          ? 'border-perf-excellent bg-perf-excellent/10'
          : 'border-perf-fail bg-perf-fail/10'
      }`}
    >
      <span
        className={`shrink-0 ${isApproved ? 'text-perf-excellent' : 'text-perf-fail'}`}
        aria-hidden="true"
      >
        {isApproved ? <CheckCircle2 size={24} /> : <XCircle size={24} />}
      </span>

      <div className="min-w-0 space-y-3">
        <div className="space-y-1">
          <p className="font-heading font-semibold text-texto">
            {isApproved ? 'Taller aprobado' : 'Taller reprobado'} · Nota{' '}
            {result.grade.toFixed(1)}
          </p>
          <p className="text-texto/80">{nextStepMessage(result.grade, hasNext)}</p>
        </div>

        {result.comment && (
          <div>
            <p className="text-sm font-semibold text-texto">Comentario de tu docente</p>
            <p className="whitespace-pre-wrap text-texto/80">{result.comment}</p>
          </div>
        )}
        {result.hints.length > 0 && (
          <div>
            <p className="text-sm font-semibold text-texto">Orientaciones</p>
            <ul className="list-disc space-y-1 pl-5 text-texto/80">
              {result.hints.map((hint) => (
                <li key={hint.id}>
                  {titles.has(hint.step) ? `${titles.get(hint.step)}: ` : ''}
                  {hint.message}
                </li>
              ))}
            </ul>
          </div>
        )}
        {result.gradeNotes && (
          <div>
            <p className="text-sm font-semibold text-texto">Observaciones sobre la nota</p>
            <p className="whitespace-pre-wrap text-texto/80">{result.gradeNotes}</p>
          </div>
        )}
      </div>
    </div>
  )
}
