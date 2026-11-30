/**
 * @module views/critical-incidents/data/workshopForms
 *
 * Talleres con formulario propio. Por ahora solo el Taller 1, la "Ficha del
 * incidente" del documento de la profesora (recibido el 30-11-2026).
 *
 * La actividad es texto literal de su documento. Los pasos son las seis
 * preguntas de su "Producto", que no se repite aparte en pantalla; bajo cada
 * una solo va el recordatorio de no usar nombres, que agrega el equipo.
 *
 * La ficha reutiliza los campos del relato (así siguen funcionando el
 * borrador y "El Impulso") y suma preguntas adicionales, que se guardan como
 * respuestas aparte. Qué campos usa cada taller lo define `getNarrativeSteps`
 * (models/criticalIncident).
 */

import type { IncidentStep } from '../../../models/criticalIncident'

export interface WorkshopForm {
  /** Texto de la actividad del taller. */
  activity: string
  /** Título y orientación de los campos del relato que usa el taller. */
  fields: Partial<Record<IncidentStep, { title: string; instruction: string }>>
  /** Preguntas fuera de los campos del relato, en orden. */
  extras: { title: string; instruction: string }[]
}

const NO_NAMES = 'No incluyas nombres propios.'

const PROMPT_BANK =
  'Banco sistematizado de prompts utilizados, acompañado de un análisis reflexivo crítico sobre su pertinencia, utilidad y aporte al proceso de reflexión pedagógica.'

/** Formularios propios, indexados por `workshopId`. */
export const WORKSHOP_FORMS: Partial<Record<string, WorkshopForm>> = {
  'workshop-1': {
    activity:
      'Los estudiantes eligen una "situación crítica" reciente de su práctica; un conflicto, una clase que salió muy mal o una que salió inesperadamente bien ej. falta de participación de estudiantes, actividad que no logró el objetivo esperado, problemas de inclusión, conflictos de convivencia, uso inadecuado del tiempo pedagógico, dificultades de evaluación u otros.',
    fields: {
      description: { title: '¿Qué ocurrió?', instruction: NO_NAMES },
      actors: {
        title: '¿Quiénes participaron?',
        instruction: 'Usa roles genéricos, sin nombres reales.',
      },
      relevance: { title: '¿Por qué fue significativo?', instruction: NO_NAMES },
    },
    extras: [
      { title: '¿Qué emociones generó? ¿Qué sentí?', instruction: NO_NAMES },
      { title: '¿Qué querían los estudiantes?', instruction: NO_NAMES },
      { title: 'Banco de prompts y análisis crítico', instruction: PROMPT_BANK },
    ],
  },
}
