import { useState } from 'react'
import { AlertCircle, ChevronDown, ChevronUp, Scale, Sparkles } from 'lucide-react'

import type { AIFeedback } from '../../../models/criticalIncident'
import { getWorkshopQuestions } from '../../critical-incidents/data/workshopForms'
import { groupHintsByQuestion } from '../../../utils/hintGroups'
import { formatDateTime } from '../../../utils/formatDateTime'
import { getPerformanceStatus } from '../../../utils/performanceStatus'

/* ------------------------------------------------
   AIPreviewBox — HU-02 / RF-02

   Propuesta ORIGINAL de la IA ("El Impulso"), de solo
   lectura. El profesor la ve antes de actuar y sirve
   para auditar qué sugirió el sistema; nunca se modifica.
   Los cambios se hacen en el FeedbackEditor.

   Muestra:
     1. La nota sugerida (escala 1.0 a 7.0) y el puntaje. La IA
        propone un nivel por criterio y el servidor calcula la
        nota con la escala de la profesora.
     2. La justificación de la nota.
     3. Por criterio de la rúbrica: el nivel (1 a 4, con su
        nombre) y por qué la IA lo propone.
     4. Las orientaciones para el estudiante ("El Impulso"),
        por pregunta y con el criterio al que apuntan.

   Las retroalimentaciones antiguas, de prueba, no traen
   niveles: se muestran sin el desglose de la rúbrica.

   IMPORTANTE: Aclara que la IA NO califica automáticamente
   al estudiante: la nota oficial la pone el docente.
   ------------------------------------------------ */

interface AIPreviewBoxProps {
  /** Propuesta original de la IA para esta reflexión. */
  feedback: AIFeedback
}

export default function AIPreviewBox({ feedback }: AIPreviewBoxProps) {
  const [showRubricDetails, setShowRubricDetails] = useState(false)

  // Orientaciones agrupadas por pregunta, en el orden del formulario del taller.
  const groups = groupHintsByQuestion(feedback.hints, getWorkshopQuestions(feedback.workshopId))

  const performanceStatus = getPerformanceStatus(feedback.suggestedGrade)
  const rubric = feedback.rubricBreakdown ?? []
  // Nombre de cada criterio, para rotular las pistas que apuntan a él.
  const criterionLabels = new Map(rubric.map((criterion) => [criterion.key, criterion.label]))

  return (
    <section
      aria-labelledby="ai-preview-title"
      className="space-y-4 rounded-xl border border-l-4 border-border border-l-accent-ia bg-accent-ia/5 p-4 md:p-5"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3
            id="ai-preview-title"
            className="inline-flex items-center gap-2 font-heading text-lg font-semibold text-texto"
          >
            <Sparkles size={20} className="text-accent-ia" aria-hidden="true" />
            Revisión diagnóstica de la IA
          </h3>
          <p className="text-sm text-texto/70">
            Propuesta generada automáticamente · {formatDateTime(feedback.createdAt)}
            {feedback.model && ` · ${feedback.model}`}
          </p>
        </div>

        {/* Badge de nota sugerida por IA */}
        <div className="inline-flex items-center gap-2 rounded-lg border border-accent-ia/30 bg-surface px-3 py-1.5 shadow-sm">
          <Scale size={16} className="text-accent-ia" aria-hidden="true" />
          <span className="text-xs font-medium text-texto/70">Nota sugerida por IA:</span>
          <span className="font-heading text-base font-bold text-accent-ia">
            {feedback.suggestedGrade.toFixed(1)}
          </span>
          <span className="text-xs text-texto/50">/ 7.0</span>
        </div>
      </header>

      {/* Tarjeta de justificación pedagógica de la IA */}
      <div className="rounded-lg border border-border/70 bg-surface/90 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-2">
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                performanceStatus === 'failed'
                  ? 'bg-perf-fail/10 text-perf-fail border border-perf-fail/30'
                  : performanceStatus === 'approved'
                    ? 'bg-perf-pass/10 text-perf-pass border border-perf-pass/30'
                    : 'bg-perf-excellent/10 text-perf-excellent border border-perf-excellent/30'
              }`}
            >
              {performanceStatus === 'failed'
                ? 'Diagnóstico: Reprobado'
                : performanceStatus === 'approved'
                  ? 'Diagnóstico: Aprobado'
                  : 'Diagnóstico: Sobresaliente'}
            </span>
            <span className="text-xs text-texto/60">
              Escala 1.0 – 7.0 (Sugerencia orientativa)
            </span>
          </div>

          <span className="inline-flex items-center gap-1 text-xs text-texto/60">
            <AlertCircle size={13} className="text-primary/70" aria-hidden="true" />
            La nota oficial la pone el docente
          </span>
        </div>

        {feedback.score !== undefined && feedback.maxScore !== undefined && (
          <p className="text-sm text-texto">
            <span className="font-semibold">Puntaje de la rúbrica:</span>{' '}
            {feedback.score}/{feedback.maxScore}
          </p>
        )}

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-texto/70">
            Justificación de la nota sugerida
          </h4>
          <p className="mt-1 text-sm leading-relaxed text-texto whitespace-pre-line">
            {feedback.gradeJustification}
          </p>
        </div>

        {/* Nivel propuesto por criterio de la rúbrica */}
        {rubric.length > 0 && (
          <div className="pt-2 border-t border-border/40">
            <button
              type="button"
              onClick={() => setShowRubricDetails((prev) => !prev)}
              aria-expanded={showRubricDetails}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary/80 transition-colors"
            >
              {showRubricDetails ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
              {showRubricDetails
                ? 'Ocultar la rúbrica'
                : `Ver el nivel propuesto en los ${rubric.length} criterios de la rúbrica`}
            </button>

            {showRubricDetails && (
              <ol className="mt-3 space-y-2">
                {rubric.map((criterion) => (
                  <li
                    key={criterion.key}
                    className="rounded border border-border bg-surface p-3 text-sm text-texto"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="font-medium">
                        {criterion.number}. {criterion.label}
                      </p>
                      <p className="inline-flex items-center gap-2 text-texto/80">
                        {/* Barras del nivel: refuerzan el texto, no lo reemplazan. */}
                        <span className="inline-flex gap-0.5" aria-hidden="true">
                          {[1, 2, 3, 4].map((step) => (
                            <span
                              key={step}
                              className={`h-2 w-3 rounded-sm ${step <= criterion.level ? 'bg-primary' : 'bg-border'}`}
                            />
                          ))}
                        </span>
                        Nivel {criterion.level} de 4
                        {criterion.levelName && ` · ${criterion.levelName}`}
                      </p>
                    </div>
                    {criterion.justification && (
                      <p className="mt-1 leading-relaxed text-texto/80">{criterion.justification}</p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>

      {/* Orientaciones pedagógicas (El Impulso) */}
      <div className="pt-2">
        <h4 className="font-heading text-sm font-semibold text-texto">
          Orientaciones pedagógicas propuestas (&ldquo;El Impulso&rdquo;)
        </h4>
        <p className="mt-1 text-base leading-relaxed text-texto">{feedback.generalComment}</p>

        {groups.length === 0 ? (
          <p className="mt-2 text-sm text-texto/70">
            La IA no detectó omisiones principales en las respuestas del taller.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {groups.map(({ key, title, hints }) => (
              <div key={key} className="rounded-lg bg-surface/60 p-3 border border-border/50">
                <h5 className="font-heading text-xs font-bold text-texto uppercase tracking-wider">
                  {title}
                </h5>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-sm leading-relaxed text-texto">
                  {hints.map((hint) => (
                    <li key={hint.id}>
                      {hint.message}
                      {hint.criterion && criterionLabels.has(hint.criterion) && (
                        <span className="block text-xs text-texto/60">
                          Criterio: {criterionLabels.get(hint.criterion)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
