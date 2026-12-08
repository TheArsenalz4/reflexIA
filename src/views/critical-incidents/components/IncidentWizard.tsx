import { useEffect } from 'react'
import type { SensitiveSection } from '../../../models/sensitiveData'
import { joinSections } from '../../../utils/sensitiveSections'
import { ArrowLeft, ArrowRight, Lock, Save, Shield } from 'lucide-react'

import Button from '../../../components/Button'
import { UNLOCK_GRADE } from '../../../models/criticalIncident'
import { formatGrade } from '../../../utils/formatGrade'
import { useIncidentWizard } from '../hooks/useIncidentWizard'
import { useTheoryReferences } from '../hooks/useTheoryReferences'
import { useSensitiveDataDetector } from '../hooks/useSensitiveDataDetector'
import { useImpulse } from '../hooks/useImpulse'
import StepWizard from './StepWizard'
import TheoryReferenceSidebar from './TheoryReferenceSidebar'
import SensitiveDataPreview from './SensitiveDataPreview'
import DraftManager from './DraftManager'
import ImpulsePanel from './ImpulsePanel'
import ConfiguredIncidentStepForm from './ConfiguredIncidentStepForm'

/* ------------------------------------------------
   IncidentWizard — asistente paso a paso de un taller
   Compone StepWizard, IncidentStepForm,
   TheoryReferenceSidebar, SensitiveDataPreview, DraftManager
   e ImpulsePanel ("El Impulso", HU-02) con la lógica de
   useIncidentWizard, useTheoryReferences,
   useSensitiveDataDetector y useImpulse.
   Solo se monta cuando el marco teórico está aprobado,
   por lo que no carga datos mientras el acceso está
   bloqueado.

   Distribución: en pantallas anchas (xl) las secciones
   del taller van a la izquierda, en el orden que
   configuró el docente, y el marco teórico a la derecha
   (no queda fijo: el <main> del layout tiene su propio
   overflow y "sticky" no funciona ahí). En el resto, una
   sola columna con el marco teórico al final, plegable.
   Si el docente desactiva esa sección, no aparece.
   ------------------------------------------------ */

interface IncidentWizardProps {
  /** Taller que se está trabajando (e.g. "workshop-1"). */
  workshopId: string
  /** Se llama tras guardar o descartar el borrador del taller. */
  onDraftChange?: () => void
  /** true si el taller ya tiene 7,0: se puede leer pero no modificar ni enviar. */
  isLocked?: boolean
}

export default function IncidentWizard({ workshopId, onDraftChange, isLocked = false }: IncidentWizardProps) {
  // Lógica del formulario por pasos y del borrador.
  const wizard = useIncidentWizard(workshopId, onDraftChange)
  // Revisión de datos sensibles (HU-05): reglas locales y, si no encuentran
  // nada, la IA del backend.
  const sensitiveDetector = useSensitiveDataDetector(workshopId)
  const configuration = wizard.configuration
  const evaluationType = configuration?.evaluationType ?? 'text'
  const openEndedQuestions =
    evaluationType === 'multiple-choice'
      ? configuration?.formSchema.questions.filter((question) => question.type === 'open-ended') ?? []
      : []
  // Preguntas a revisar, cada una con su clave: el backend marca cada
  // hallazgo en su pregunta. Con formulario propio, sus pasos, rotulados como
  // los ve el estudiante.
  const narrativeSections: SensitiveSection[] = wizard.ownForm
    ? wizard.steps.map((step) => ({
        key: step.id,
        title: step.title,
        text: (wizard.values[step.id] ?? wizard.answers[step.id] ?? '').trim(),
      }))
    : [
        { key: 'context', title: 'Contexto', text: (wizard.values.context ?? '').trim() },
        { key: 'description', title: 'Descripción del incidente', text: (wizard.values.description ?? '').trim() },
        { key: 'actors', title: 'Actores involucrados', text: (wizard.values.actors ?? '').trim() },
        { key: 'relevance', title: 'Relevancia pedagógica', text: (wizard.values.relevance ?? '').trim() },
        ...Object.entries(wizard.answers)
          .filter(([key]) => key.startsWith('guiding-'))
          .map(([key, value]) => ({
            key,
            title: wizard.steps.find((step) => step.id === key)?.title ?? key,
            text: value,
          })),
      ]
  const sectionsToCheck: SensitiveSection[] = [
    ...narrativeSections,
    ...openEndedQuestions.map((question) => ({
      key: `choice-${question.id}`,
      title: question.prompt,
      text: (wizard.answers[`choice-${question.id}`] ?? '').trim(),
    })),
  ]
  // El texto que se revisó tiene que ser el mismo que hay en pantalla.
  const narrativeToCheck = joinSections(sectionsToCheck).text
  const hasPassedSensitiveCheck =
    sensitiveDetector.hasAnalyzed &&
    sensitiveDetector.analyzedText === narrativeToCheck &&
    sensitiveDetector.hasConfirmedAnonymization
  // "El Impulso": pide orientaciones a la IA y lleva el contador de intentos.
  // Guarda el borrador antes de pedir (no descuenta intentos) y avisa al
  // selector de talleres cuando se registra un intento. Está en los 4
  // talleres: el servidor evalúa todas sus preguntas con la rúbrica de cada uno.
  const impulse = useImpulse({
    workshopId,
    values: wizard.values,
    answers: wizard.answers,
    maxAttempts: wizard.workshop?.maxAttempts ?? null,
    hasSensitiveData: sensitiveDetector.hasSensitiveData,
    hasPassedSensitiveCheck,
    impulseAvailable: evaluationType === 'text' && !isLocked,
    unavailableReason: isLocked ? 'Este taller ya tiene nota 7.0.' : undefined,
    hasCompleteNarrative: wizard.allStepsCompleted,
    saveDraft: wizard.saveDraft,
    onAttemptRegistered: onDraftChange,
    steps: wizard.steps,
  })
  const orderedSections = [...(configuration?.sections ?? [])]
    .filter((section) => section.enabled)
    .sort((a, b) => a.order - b.order)
  const enabledSections = new Set(orderedSections.map((section) => section.id))
  const supportsSensitiveCheck = evaluationType === 'text' || openEndedQuestions.length > 0
  const {
    theory,
    isLoading: isLoadingTheory,
    error: theoryError,
    retry: retryTheory,
  } = useTheoryReferences(workshopId)

  // Limpia los resultados de detección sensible al cambiar de taller
  useEffect(() => {
    sensitiveDetector.clearResults()
  }, [workshopId, sensitiveDetector.clearResults])

  useEffect(() => {
    sensitiveDetector.clearResults()
  }, [wizard.values, wizard.answers, sensitiveDetector.clearResults])

  // Revisa todas las respuestas: primero en el navegador y, si no hay nada,
  // en el backend con la IA. Solo al apretar el botón, nunca mientras escribe.
  const handleDetectSensitiveData = () => void sensitiveDetector.analyze(sectionsToCheck)

  /* ---- Estado de carga ---- */
  if (wizard.isLoading) {
    return (
      <div
        className="space-y-3"
        role="status"
        aria-busy="true"
        aria-label="Cargando el taller"
      >
        <div className="h-9 rounded-lg bg-border/50 animate-pulse" />
        <div className="h-72 rounded-xl bg-border/50 animate-pulse" />
      </div>
    )
  }

  /* ---- Estado de error ---- */
  if (wizard.loadError || !wizard.workshop) {
    return (
      <div role="alert" className="rounded-xl border border-border bg-surface p-6 space-y-4">
        <p className="text-texto">{wizard.loadError}</p>
        <Button variant="outline" onClick={wizard.retryLoad}>
          Reintentar
        </Button>
      </div>
    )
  }

  /* ---- Taller bloqueado por el flujo lineal ---- */
  if (wizard.workshop.status === 'locked') {
    return (
      <div className="rounded-xl border border-border bg-surface p-6 flex items-start gap-4">
        <span className="text-primary shrink-0" aria-hidden="true">
          <Lock size={24} />
        </span>
        <div className="space-y-1">
          <h2 className="font-heading font-semibold text-lg text-texto">
            {wizard.workshop.title} bloqueado
          </h2>
          <p className="text-texto/70">
            Este taller se abre cuando apruebes el anterior con un {formatGrade(UNLOCK_GRADE)} o más.
          </p>
        </div>
      </div>
    )
  }

  const showTheory = enabledSections.has('theory-framework')

  return (
    <div
      className={
        showTheory
          ? 'grid gap-6 xl:grid-cols-[minmax(0,1fr)_clamp(20rem,26vw,30rem)] xl:items-start'
          : 'grid gap-6'
      }
    >
      <div className="min-w-0 space-y-6">
      {orderedSections.length === 0 && (
        <p className="rounded-xl border border-border bg-surface p-5 text-texto/70">
          El docente desactivó todas las secciones de este taller. Contacta a tu docente guía.
        </p>
      )}

      {orderedSections.filter((setting) => setting.id !== 'theory-framework').map((setting) => {
        switch (setting.id) {
          case 'objectives-context':
            // Con formulario propio se muestran el objetivo y la actividad del documento.
            if (wizard.ownForm) {
              return (
                <section key={setting.id} className="space-y-4 rounded-xl border border-border bg-surface p-4 md:p-6">
                  <div className="space-y-1">
                    <h2 className="font-heading text-lg font-semibold text-texto">Objetivo</h2>
                    <p className="leading-relaxed text-texto/80">{wizard.workshop?.description}</p>
                  </div>
                  <div className="space-y-1">
                    <h2 className="font-heading text-lg font-semibold text-texto">Actividad</h2>
                    {wizard.ownForm.activity.map((paragraph) => (
                      <p key={paragraph} className="leading-relaxed text-texto/80">{paragraph}</p>
                    ))}
                  </div>
                </section>
              )
            }
            return (
              <section key={setting.id} className="space-y-2 rounded-xl border border-border bg-surface p-4 md:p-6">
                <h2 className="font-heading text-lg font-semibold text-texto">Objetivo y contexto</h2>
                <p className="text-texto/70">{wizard.workshop?.description}</p>
                <p className="text-sm text-primary">{wizard.workshop?.topic}</p>
              </section>
            )
          case 'incident-form':
            return (
              <section key={setting.id} aria-label="Formulario del taller" className="space-y-4">
                <StepWizard
                  steps={wizard.steps}
                  currentStepId={wizard.currentStep.id}
                  completion={wizard.stepCompletion}
                  canGoToStep={wizard.canGoToStep}
                  onGoToStep={wizard.goToStep}
                />
                <ConfiguredIncidentStepForm
                  evaluationType={evaluationType}
                  configuration={configuration!}
                  step={wizard.currentStep}
                  totalSteps={wizard.steps.length}
                  value={wizard.currentValue}
                  onChange={(answer) => wizard.setFieldValue(wizard.currentStep.id, answer)}
                  error={wizard.stepError}
                  readOnly={isLocked}
                />

                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                  <Button
                    variant="outline"
                    icon={<ArrowLeft size={18} />}
                    onClick={wizard.goBack}
                    disabled={wizard.isFirstStep}
                  >
                    Atrás
                  </Button>
                  {!(isLocked && wizard.isLastStep) && (
                  <Button
                    icon={
                      wizard.isLastStep
                        ? supportsSensitiveCheck
                          ? <Shield size={18} />
                          : <Save size={18} />
                        : <ArrowRight size={18} />
                    }
                    isLoading={
                      wizard.isLastStep &&
                      (supportsSensitiveCheck
                        ? sensitiveDetector.isAnalyzing
                        : wizard.submissionStatus === 'sending')
                    }
                    onClick={
                      wizard.isLastStep
                        ? supportsSensitiveCheck
                          ? handleDetectSensitiveData
                          : () => void wizard.submitWork()
                        : wizard.goNext
                    }
                    disabled={
                      wizard.isLastStep
                        ? !wizard.allStepsCompleted ||
                          sensitiveDetector.isAnalyzing ||
                          wizard.submissionStatus === 'sending' ||
                          wizard.submissionStatus === 'sent'
                        : !wizard.stepCompletion[wizard.currentStep.id]
                    }
                  >
                    {wizard.isLastStep
                      ? supportsSensitiveCheck
                        ? 'Detectar datos sensibles'
                        : wizard.submissionStatus === 'sent'
                          ? 'Trabajo enviado'
                          : 'Enviar trabajo a revisión'
                      : 'Siguiente'}
                  </Button>
                  )}
                </div>

                {!isLocked && supportsSensitiveCheck &&
                  (sensitiveDetector.hasAnalyzed ||
                    sensitiveDetector.isAnalyzing ||
                    sensitiveDetector.analysisError) && (
                    <SensitiveDataPreview
                      flaggedSections={sensitiveDetector.flaggedSections}
                      detectedWords={sensitiveDetector.detectedWords}
                      isAnalyzing={sensitiveDetector.isAnalyzing}
                      analysisError={sensitiveDetector.analysisError}
                      hasAnalyzed={sensitiveDetector.hasAnalyzed}
                      hasSensitiveData={sensitiveDetector.hasSensitiveData}
                      hasConfirmedAnonymization={hasPassedSensitiveCheck}
                      reviewedWithAI={sensitiveDetector.reviewedWithAI}
                      reviewNotice={sensitiveDetector.reviewNotice}
                      onRetry={handleDetectSensitiveData}
                      onConfirmAnonymization={sensitiveDetector.confirmAnonymization}
                      onDismiss={sensitiveDetector.clearResults}
                      onCancel={sensitiveDetector.cancelAnalysis}
                      onSubmit={hasPassedSensitiveCheck ? wizard.submitWork : undefined}
                      isSubmitting={wizard.submissionStatus === 'sending'}
                      isSubmitted={wizard.submissionStatus === 'sent'}
                      submitError={wizard.submissionError}
                    />
                  )}
                {!supportsSensitiveCheck && wizard.submissionError && (
                  <p role="alert" className="rounded-lg border border-border bg-surface p-3 text-sm text-primary">
                    {wizard.submissionError}
                  </p>
                )}
                {!supportsSensitiveCheck && wizard.submissionStatus === 'sent' && (
                  <p role="status" className="rounded-lg border border-accent-ia/30 bg-accent-ia/5 p-3 text-sm text-texto">
                    Trabajo enviado al docente para revisión.
                  </p>
                )}
              </section>
            )
          // El intercambio entre estudiantes no existe: la sección no se muestra.
          // Los aportes de pares se registran en los pasos del Taller 3.
          case 'peer-feedback':
            return null
          case 'evaluation-rubric':
            return (
              <section key={setting.id} className="space-y-4 rounded-xl border border-border bg-surface p-4">
                <div>
                  <h2 className="font-heading font-semibold text-texto">Revisión y El Impulso</h2>
                  <p className="mt-1 text-sm text-texto/70">
                    La revisión oficial corresponde al docente guía y utiliza la escala institucional
                    de 1.0 a 7.0. Los intentos se consumen solo al pedir un impulso.
                  </p>
                </div>
                {evaluationType === 'text' && <ImpulsePanel impulse={impulse} />}
              </section>
            )
          case 'prompt-bank':
            // Con formulario propio, el banco de prompts ya es uno de sus pasos.
            if (wizard.ownForm) return null
            return (
              <section key={setting.id} className="space-y-2 rounded-xl border border-border bg-surface p-4">
                <h2 className="font-heading font-semibold text-texto">Banco de prompts y análisis</h2>
                {configuration?.formSchema.guidingQuestions.length ? (
                  <ul className="list-inside list-disc space-y-1 text-texto/80">
                    {configuration.formSchema.guidingQuestions.map((question, index) => (
                      <li key={`${index}-${question}`}>{question}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-texto/70">No hay preguntas orientadoras adicionales.</p>
                )}
              </section>
            )
        }
      })}

      {enabledSections.has('incident-form') && !isLocked && (
        <DraftManager
          saveStatus={wizard.saveStatus}
          savedAt={wizard.savedAt}
          lastSaveWasAuto={wizard.lastSaveWasAuto}
          hasDraft={wizard.hasDraft}
          isDirty={wizard.isDirty}
          attemptsUsed={
            impulse.isLoadingAttempts ? wizard.workshop.attemptsUsed : impulse.attemptsUsed
          }
          maxAttempts={impulse.maxAttempts}
          onSave={wizard.saveDraft}
          onDiscard={() => {
            sensitiveDetector.clearResults()
            return wizard.discardDraft()
          }}
        />
      )}
      </div>

      {showTheory && (
        <div className="min-w-0">
          <TheoryReferenceSidebar
            theory={theory}
            isLoading={isLoadingTheory}
            error={theoryError}
            onRetry={retryTheory}
          />
        </div>
      )}
    </div>
  )
}
