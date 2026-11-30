import { Check } from 'lucide-react'

import type { WorkshopFormStep } from '../../../models/criticalIncident'

/* ------------------------------------------------
   StepWizard — indicador de los pasos configurados (RF-03)
   Sin estado propio (R5): recibe todo desde
   useIncidentWizard. En móvil (360 px) muestra solo
   los números. Desde `sm` agrega el título del paso
   actual; los títulos de los 4 pasos solo desde `xl`,
   porque entre `md` y `xl` el menú lateral de la app ya
   ocupa 240 px y no caben todos sin apretarse.
   ------------------------------------------------ */

interface StepWizardProps {
  steps: WorkshopFormStep[]
  /** Identificador del paso actual. */
  currentStepId: string
  /** Si cada paso tiene su campo obligatorio completo. */
  completion: Record<string, boolean>
  /** Si se puede ir a un paso (todos los anteriores completos). */
  canGoToStep: (step: string) => boolean
  onGoToStep: (step: string) => void
}

export default function StepWizard({
  steps,
  currentStepId,
  completion,
  canGoToStep,
  onGoToStep,
}: StepWizardProps) {
  // Con más de 4 pasos (los talleres tienen de 6 a 10) los títulos no caben en la barra:
  // quedan solo los números, más juntos. En celular van sin la línea que los
  // une y pasan a una segunda fila si no caben (el Taller 2 tiene 10). El
  // título del paso actual se lee en el formulario, justo debajo.
  const isCompact = steps.length > 4

  return (
    <nav aria-label="Pasos del registro del incidente">
      <ol
        className={
          isCompact ? 'flex flex-wrap items-center gap-1 sm:flex-nowrap sm:gap-0' : 'flex items-center'
        }
      >
        {steps.map((step, index) => {
          const isCurrent = step.id === currentStepId
          const isDone = completion[step.id]
          const isReachable = canGoToStep(step.id)

          return (
            <li
              key={step.id}
              className={`flex items-center last:flex-none ${isCompact ? 'sm:flex-1' : 'flex-1'}`}
            >
              <button
                type="button"
                onClick={() => onGoToStep(step.id)}
                disabled={!isReachable}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`Paso ${step.order}: ${step.title}${isDone ? ' (completado)' : ''}`}
                className={`
                  flex items-center gap-2 rounded-lg ${isCompact ? 'p-0.5' : 'p-1'}
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50
                  disabled:cursor-not-allowed disabled:opacity-60
                `}
              >
                <span
                  className={`
                    flex shrink-0 items-center justify-center ${isCompact ? 'h-8 w-8' : 'h-9 w-9'}
                    rounded-full border-2 text-sm font-semibold transition-colors
                    ${
                      isCurrent
                        ? 'border-primary bg-primary text-white'
                        : isDone
                          ? 'border-accent-ia bg-accent-ia text-white'
                          : 'border-border bg-surface text-texto/60'
                    }
                  `}
                >
                  {isDone && !isCurrent ? (
                    <Check size={16} aria-hidden="true" />
                  ) : (
                    step.order
                  )}
                </span>
                {!isCompact && (
                  <span
                    className={`text-sm font-medium ${
                      isCurrent
                        ? 'hidden sm:inline text-primary'
                        : 'hidden xl:inline text-texto/70'
                    }`}
                  >
                    {step.title}
                  </span>
                )}
              </button>

              {index < steps.length - 1 && (
                <span
                  className={`h-0.5 flex-1 rounded-full ${isCompact ? 'mx-1 hidden sm:block' : 'mx-2'} ${
                    isDone ? 'bg-accent-ia' : 'bg-border'
                  }`}
                  aria-hidden="true"
                />
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
