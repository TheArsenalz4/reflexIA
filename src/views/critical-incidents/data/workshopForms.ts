/**
 * @module views/critical-incidents/data/workshopForms
 *
 * Talleres con formulario propio. Por ahora solo el Taller 1, la "Ficha del
 * incidente" del documento de la profesora (recibido el 30-11-2026).
 *
 * Los títulos son las preguntas de la ficha y las orientaciones son las
 * definiciones de su rúbrica, sin cambios (salvo el recordatorio de no usar
 * nombres, que agrega el equipo). El paso de contexto lo agrega el equipo:
 * la rúbrica lo pide dentro de "Descripción del hecho".
 *
 * La ficha reutiliza los cuatro campos del relato (así siguen funcionando el
 * borrador y "El Impulso") y suma preguntas adicionales, que se guardan como
 * respuestas aparte.
 */

import type { IncidentStep } from '../../../models/criticalIncident'

export interface WorkshopForm {
  /** Cambios sobre los cuatro campos del relato; lo que no se indique queda igual. */
  fields: Record<IncidentStep, { title: string; instruction?: string }>
  /** Preguntas fuera de los cuatro campos, en orden. */
  extras: { title: string; instruction: string }[]
}

/** Formularios propios, indexados por `workshopId`. */
export const WORKSHOP_FORMS: Partial<Record<string, WorkshopForm>> = {
  'workshop-1': {
    fields: {
      context: { title: '¿En qué contexto ocurrió?' },
      description: {
        title: '¿Qué ocurrió?',
        instruction:
          'Corresponde a la capacidad de relatar el incidente crítico de manera detallada, clara y contextualizada, incorporando información relevante del entorno, secuencia de los hechos y condiciones en que ocurrió, permitiendo comprender completamente la situación pedagógica analizada. No incluyas nombres propios.',
      },
      actors: {
        title: '¿Quiénes participaron?',
        instruction:
          'Se refiere a la capacidad de identificar y caracterizar a todos los participantes del incidente, reconociendo sus roles, interacciones y características relevantes (docente, estudiantes, contexto escolar), evidenciando comprensión de cómo influyeron en la situación. Usa roles genéricos, sin nombres reales.',
      },
      relevance: {
        title: '¿Por qué fue significativo?',
        instruction:
          'Implica justificar de manera profunda la importancia del incidente, demostrando su impacto en el proceso de enseñanza-aprendizaje, su valor para el desarrollo profesional docente y su pertinencia como objeto de análisis reflexivo.',
      },
    },
    extras: [
      {
        title: '¿Qué emociones generó? ¿Qué sentí?',
        instruction:
          'Se relaciona con la capacidad de identificar, describir y analizar críticamente las propias emociones y las de los estudiantes, comprendiendo cómo estas influyeron en las decisiones pedagógicas y en el desarrollo de la situación.',
      },
      {
        title: '¿Qué querían los estudiantes?',
        instruction:
          'Hace referencia a la capacidad de interpretar las necesidades, intereses, motivaciones o intenciones de los estudiantes, analizando su comportamiento desde una perspectiva pedagógica y considerando factores contextuales, sociales y emocionales.',
      },
      {
        title: 'Banco de prompts y análisis crítico',
        instruction:
          'Banco sistematizado de prompts utilizados, acompañado de un análisis reflexivo crítico sobre su pertinencia, utilidad y aporte al proceso de reflexión pedagógica.',
      },
    ],
  },
}
