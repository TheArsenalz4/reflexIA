/**
 * @component ScoreCard
 *
 * Pantalla de resultados tras completar un intento del cuestionario.
 *
 * Muestra: puntaje con indicador visual circular, estado de
 * aprobación/reprobación, cuántas respuestas fueron correctas e
 * incorrectas, intentos restantes y acciones (reintentar o continuar a
 * talleres). No dice cuáles fueron correctas, para no delatar el banco de
 * preguntas (decidido el 30-11-2026, F-5).
 *
 * No tiene estado propio (R5): recibe todo desde useTheoryQuiz.
 * Usa solo tokens de color y tipografía (R3).
 * Textos de interfaz en español (R10).
 */

import { useNavigate } from 'react-router-dom'
import { ArrowRight, RotateCcw } from 'lucide-react'
import Button from '../../../components/Button'
import type { QuizAttempt, TheoryApprovalStatus, QuizConfig } from '../../../models/theoryQuiz'
import type { PerformanceStatus } from '../../../models/teacherDashboard'
import { formatGrade } from '../../../utils/formatGrade'
import BlockedNotice from './BlockedNotice'

/**
 * Color de la nota según la rueda de desempeño (AI_GUIDELINES §4). Un
 * intento rendido nunca es "no entregado": la nota 1,0 también es reprobada.
 */
const GRADE_TEXT_CLASS: Record<PerformanceStatus, string> = {
  'not-submitted': 'text-perf-fail',
  failed: 'text-perf-fail',
  approved: 'text-perf-pass',
  excellent: 'text-perf-excellent',
}

interface ScoreCardProps {
  /** Último intento completado. */
  attempt: QuizAttempt
  /** Estado de aprobación del estudiante. */
  approval: TheoryApprovalStatus
  /** Configuración del cuestionario. */
  config: QuizConfig
  /** Si usó todos los intentos sin aprobar (muestra el aviso de bloqueo). */
  isBlocked: boolean
  /** Nota máxima del próximo intento (null si ya no puede rendir). */
  nextMaxGrade: number | null
  /** Si el próximo intento empieza un bloque con nota máxima menor. */
  startsLowerBlock: boolean
  /** Desempeño de una nota según la rueda, para elegir su color. */
  getGradePerformance: (grade: number) => PerformanceStatus
  /** Callback para volver a la intro y reintentar. */
  onRetry: () => void
}

export default function ScoreCard({
  attempt,
  approval,
  config,
  isBlocked,
  nextMaxGrade,
  startsLowerBlock,
  getGradePerformance,
  onRetry,
}: ScoreCardProps) {
  const navigate = useNavigate()
  const { score, totalQuestions, status, attemptNumber, grade, maxGrade } = attempt
  // Las no respondidas (por tiempo agotado) cuentan como incorrectas.
  const incorrect = totalQuestions - score
  const percentage = Math.round((score / totalQuestions) * 100)
  const passed = score >= config.passingScore
  const hasAttemptsRemaining = approval.result
    ? approval.result.hasAttemptsRemaining
    : false
  const attemptsUsed = approval.result?.attemptsUsed ?? attemptNumber
  const timedOut = status === 'timed-out'
  const block = Math.ceil(attemptNumber / config.attemptsPerBlock)
  const gradeClass = GRADE_TEXT_CLASS[getGradePerformance(grade)]

  // Ángulo para el indicador circular SVG
  const circumference = 2 * Math.PI * 54 // radio = 54
  const strokeOffset = circumference - (percentage / 100) * circumference

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-6">
      {/* Tarjeta principal de resultado */}
      <div
        className={`flex flex-col items-center gap-6 rounded-2xl border p-6 text-center sm:p-8 ${
          passed
            ? 'border-accent-ia/30 bg-accent-ia/5'
            : 'border-perf-fail/30 bg-perf-fail/5'
        }`}
      >
        {/* Indicador circular de puntaje */}
        <div className="relative h-32 w-32">
          <svg
            viewBox="0 0 120 120"
            className="h-full w-full -rotate-90"
            aria-hidden="true"
          >
            {/* Fondo del círculo */}
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              className="text-border"
            />
            {/* Progreso */}
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeOffset}
              className={`transition-[stroke-dashoffset] duration-700 ease-out ${
                passed ? 'stroke-accent-ia' : 'stroke-perf-fail'
              }`}
            />
          </svg>
          {/* Texto del porcentaje */}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              className={`font-heading text-2xl font-bold ${
                passed ? 'text-accent-ia' : 'text-perf-fail'
              }`}
            >
              {percentage}%
            </span>
            <span className="text-xs text-texto/70">
              {score}/{totalQuestions}
            </span>
          </div>
        </div>

        {/* Nota del intento con el color de la rueda (T4) */}
        <p className="font-heading text-lg font-semibold text-texto">
          Nota <span className={gradeClass}>{formatGrade(grade)}</span>
          <span className="ml-2 text-sm font-normal text-texto/70">
            (máxima de este intento: {formatGrade(maxGrade)})
          </span>
        </p>

        {/* Estado y mensaje */}
        <div>
          <h2
            className={`mb-2 font-heading text-xl font-bold sm:text-2xl ${
              passed ? 'text-accent-ia' : 'text-perf-fail'
            }`}
          >
            {passed
              ? '¡Evaluación aprobada!'
              : timedOut
                ? 'Tiempo agotado'
                : 'Evaluación no aprobada'}
          </h2>
          <p className="mx-auto max-w-md text-base leading-relaxed text-texto/80">
            {passed
              ? 'Has demostrado dominio del marco teórico. Los talleres prácticos están desbloqueados.'
              : timedOut
                ? `El tiempo se agotó antes de completar todas las respuestas. Obtuviste ${score} de ${totalQuestions} (se requieren ${config.passingScore}).`
                : `Necesitas al menos ${config.passingScore} respuestas correctas de ${totalQuestions} para aprobar. Obtuviste ${score}.`}
          </p>
        </div>

        {/* Información de intentos */}
        <div className="flex flex-wrap justify-center gap-3">
          <div className="rounded-lg border border-border bg-surface px-4 py-2 text-sm text-texto">
            Intento {attemptNumber} de {config.maxAttempts} · Bloque {block} · Nota máxima {formatGrade(maxGrade)}
          </div>
          <div className="rounded-lg border border-border bg-surface px-4 py-2 text-sm text-texto">
            Correctas: <strong>{score}</strong> · Incorrectas: <strong>{incorrect}</strong>
          </div>
          <div className="rounded-lg border border-border bg-surface px-4 py-2 text-sm text-texto">
            Mínimo para aprobar: {config.passingScore}/{totalQuestions}
          </div>
        </div>

        {/* Botones de acción */}
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          {passed ? (
            <Button
              variant="primary"
              size="lg"
              icon={<ArrowRight size={18} />}
              onClick={() => navigate('/estudiante/talleres')}
              className="bg-accent-ia hover:bg-accent-ia/90 focus-visible:ring-accent-ia/50"
            >
              Continuar a los talleres
            </Button>
          ) : hasAttemptsRemaining && !isBlocked ? (
            <div className="flex flex-col items-center gap-2">
              <Button
                variant="primary"
                size="lg"
                icon={<RotateCcw size={18} />}
                onClick={onRetry}
              >
                Reintentar evaluación ({config.maxAttempts - attemptsUsed} restante
                {config.maxAttempts - attemptsUsed !== 1 ? 's' : ''})
              </Button>
              {startsLowerBlock && nextMaxGrade !== null && (
                <p className="text-sm text-texto/80">
                  El próximo intento tiene nota máxima <strong>{formatGrade(nextMaxGrade)}</strong>.
                </p>
              )}
            </div>
          ) : (
            <BlockedNotice maxAttempts={config.maxAttempts} />
          )}
        </div>
      </div>
    </div>
  )
}
