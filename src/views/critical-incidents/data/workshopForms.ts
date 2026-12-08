/**
 * @module views/critical-incidents/data/workshopForms
 *
 * Formulario propio de cada taller, según los documentos de la profesora
 * (recibidos el 30-11-2026).
 *
 * La actividad es texto literal de su documento. Los pasos salen de lo que
 * pide el "Producto" de cada taller, que no se repite aparte en pantalla:
 * las preguntas de la ficha (1), las filas de la matriz (2), el mapa y el
 * registro de aportes (3) y las secciones del diseño de intervención (4).
 *
 * Solo el Taller 1 usa los campos del relato. Las demás preguntas se guardan
 * como respuestas aparte (`guiding-N`); en los talleres 2 a 4 todas son así.
 * "El Impulso" evalúa todas las preguntas de cada taller: el backend tiene
 * las mismas, con las mismas claves (`rubricas.py`). Si aquí cambia una
 * pregunta o su orden, hay que cambiarla también allá.
 */

import { INCIDENT_STEPS, type HintStep, type IncidentStep } from '../../../models/criticalIncident'

export interface WorkshopForm {
  /** Párrafos de la actividad del taller. */
  activity: string[]
  /** Título y orientación de los campos del relato que usa el taller. */
  fields: Partial<Record<IncidentStep, { title: string; instruction: string }>>
  /** Preguntas fuera de los campos del relato, en orden. */
  extras: { title: string; instruction: string; placeholder?: string }[]
}

const NO_NAMES = 'No incluyas nombres propios.'

const PROMPT_BANK =
  'Banco sistematizado de prompts utilizados, acompañado de un análisis reflexivo crítico sobre su pertinencia, utilidad y aporte al proceso de reflexión pedagógica.'

/** Formularios propios, indexados por `workshopId`. */
export const WORKSHOP_FORMS: Partial<Record<string, WorkshopForm>> = {
  'workshop-1': {
    activity: [
      'Los estudiantes eligen una "situación crítica" reciente de su práctica; un conflicto, una clase que salió muy mal o una que salió inesperadamente bien ej. falta de participación de estudiantes, actividad que no logró el objetivo esperado, problemas de inclusión, conflictos de convivencia, uso inadecuado del tiempo pedagógico, dificultades de evaluación u otros.',
    ],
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
  'workshop-2': {
    activity: [
      'Retomando la ficha de incidente crítico elaborada en el Taller 1, los estudiantes profundizarán el análisis de la situación utilizando una matriz de análisis de contradicciones. Para ello deberán contrastar lo planificado con lo que realmente ocurrió, identificar las causas de dicha discrepancia, examinar las decisiones adoptadas y reflexionar sobre los factores contextuales, institucionales y personales que influyeron en el desarrollo del incidente.',
    ],
    fields: {},
    // Filas de la matriz de análisis de contradicciones.
    extras: [
      {
        title: '¿Qué planifiqué?',
        instruction: '¿Qué objetivos, actividades o resultados esperaba lograr?',
      },
      {
        title: '¿Qué ocurrió realmente?',
        instruction: '¿Qué sucedió durante la clase? ¿Qué aspectos fueron distintos a lo esperado?',
      },
      {
        title: 'Nivel descriptivo',
        instruction:
          '¿Qué sucedió? ¿Cómo se desarrolló la situación? ¿Quiénes participaron? ¿Qué evidencias permiten describir objetivamente el incidente?',
      },
      {
        title: 'Nivel analítico: causas',
        instruction:
          '¿Por qué sucedió? ¿Cuáles fueron las principales causas del incidente? Identifique al menos dos factores que contribuyeron a su aparición.',
      },
      {
        title: 'Nivel analítico: decisiones pedagógicas',
        instruction:
          '¿Qué decisiones tomó durante la situación? ¿Por qué actuó de esa manera? ¿Cómo influyeron esas decisiones en lo ocurrido?',
      },
      {
        title: 'Nivel analítico: contexto',
        instruction:
          '¿Cómo influyeron factores asociados al grupo, tiempo, espacio, recursos o características de los estudiantes?',
      },
      {
        title: 'Nivel crítico: factores institucionales y sociales',
        instruction:
          '¿Qué factores institucionales, sociales o culturales ayudan a comprender la situación?',
      },
      {
        title: 'Nivel crítico: aprendizaje de los estudiantes',
        instruction:
          '¿Cómo afectó la situación al aprendizaje, participación o experiencias de los estudiantes?',
      },
      {
        title: 'Nivel crítico: creencias docentes',
        instruction:
          '¿Qué creencias o supuestos pedagógicos estuvieron presentes en su manera de interpretar o enfrentar la situación?',
      },
      {
        title: 'Reflexión de mejora',
        instruction:
          '¿Qué haría diferente si volviera a enfrentar una situación similar? ¿Qué aprendizaje profesional obtiene de este análisis?',
      },
    ],
  },
  'workshop-3': {
    activity: [
      'A partir del incidente crítico analizado en los talleres anteriores, cada estudiante deberá contrastar su experiencia con conceptos, teorías o autores relevantes de la literatura pedagógica y con los aportes de pares y/o docentes.',
      'El propósito es responder a la pregunta:',
      '¿Cómo ayuda la teoría a comprender, reinterpretar y explicar lo que ocurrió en mi práctica?',
      'Se espera que el estudiante identifique conceptos que permitan comprender las causas del incidente, fundamentar decisiones pedagógicas y proyectar acciones de mejora.',
      'Como ejemplos: Si el problema fue la disciplina, se revisan textos breves sobre gestión de aula democrática. Si fue la apatía, sobre motivación intrínseca. Se busca que el docente diga: "Ah, lo que me pasó se explica mediante este concepto".',
    ],
    fields: {},
    extras: [
      {
        title: 'Mapa conceptual',
        instruction:
          'Mapa conceptual que vincula tu experiencia con 1 o 2 conceptos teóricos. El mapa no debe solo nombrar conceptos, sino explicar cómo la teoría ayuda a comprender lo ocurrido en la práctica. Debe incluir teoría relevante (no solo ideas generales), explicar tu caso usando la teoría para analizar y proponer acción docente. Un buen mapa conceptual no solo muestra conceptos, sino que explica lo que ocurrió en la práctica.',
        // La plataforma no recibe imágenes: el mapa se escribe.
        placeholder: 'Escribe los conceptos de tu mapa y cómo se conectan. No incluyas nombres reales.',
      },
      {
        title: 'Aporte de pares: observación o sugerencia',
        instruction:
          'Antes de la entrega final, cada estudiante deberá compartir su mapa conceptual con al menos dos compañeros o docentes para recibir retroalimentación. El propósito de esta instancia es enriquecer la comprensión del incidente, ampliar perspectivas y fortalecer la relación entre teoría y práctica. ¿Qué observación o sugerencia realizó mi compañero/a o docente? ¿Cómo contribuyó este aporte a mejorar mi comprensión del incidente?',
      },
      {
        title: 'Aporte de pares: lo cuestionado o complementado',
        instruction:
          '¿Qué aspecto de mi análisis fue cuestionado o complementado? ¿Modifiqué alguna parte de mi interpretación? ¿Por qué?',
      },
      {
        title: 'Aporte de pares: nueva perspectiva',
        instruction:
          '¿Qué nueva perspectiva surgió a partir del diálogo? ¿Cómo fortaleció este aporte la relación entre teoría y práctica?',
      },
      {
        title: 'Reflexión final sobre los aportes de pares',
        instruction:
          '¿De qué manera el diálogo con mis compañeros contribuyó a ampliar, profundizar o modificar mi comprensión del incidente crítico?',
      },
      // Su producto no lo nombra, pero su rúbrica lo evalúa (criterio 7).
      { title: 'Banco de prompts y análisis crítico', instruction: PROMPT_BANK },
    ],
  },
  'workshop-4': {
    activity: [
      'A partir del incidente crítico analizado en los talleres anteriores, deberán diseñar una intervención pedagógica transformada (incorporando los aprendizajes obtenidos desde la reflexión, el análisis crítico y la confrontación teórica).',
      'La propuesta debe responder a la pregunta:',
      '¿Qué haría diferente si volviera a enfrentar esta situación y por qué?',
      'Para esto deberán justificar cada modificación utilizando fundamentos pedagógicos revisados durante la carrera.',
    ],
    fields: {},
    // Secciones del Diseño de Intervención Pedagógica Transformada (DIPT).
    extras: [
      { title: 'Incidente crítico seleccionado', instruction: 'Resumen breve' },
      {
        title: 'Aprendizajes obtenidos',
        instruction:
          '¿ Qué comprendí sobre la situación, mis decisiones pedagógicas y mi rol docente después del proceso de análisis y confrontación teórica?',
      },
      {
        title: 'Cambios propuestos',
        instruction:
          'Antes: ¿Qué hacía? ¿Por qué no funcionó? Después: ¿Qué haré ahora? ¿Por qué debería funcionar?',
      },
      {
        title: 'Fundamentación teórica',
        instruction:
          'Explicar de qué manera los conceptos, teorías o autores estudiados ayudan a justificar las modificaciones propuestas y por qué estas podrían contribuir a mejorar los procesos de enseñanza y aprendizaje.',
      },
      {
        title: 'Indicadores de éxito',
        instruction:
          'Definir indicadores observables y evidencias concretas que permitan evaluar si las acciones implementadas produjeron los efectos esperados sobre la enseñanza, la participación o el aprendizaje de los estudiantes.',
      },
      {
        title: 'Reflexión sobre la transformación profesional',
        instruction:
          '¿Qué aprendí sobre mí como docente durante este proceso? ¿Qué creencias o supuestos fueron cuestionados? ¿Qué decisiones diferentes tomaría si enfrentara nuevamente esta situación?',
      },
      {
        title: 'Matriz de transformación profesional',
        instruction:
          'Aspecto a mejorar, evidencia del problema, acción de mejora, fundamento teórico e indicador de éxito.',
        placeholder:
          'Ej. 1: Gestión de aula · Dispersión constante · Implementar rutina inicial · Perrenoud · 90% del curso sigue instrucciones en menos de 2 minutos\nEj. 2: Participación · Baja atención · Actividades cooperativas · Zabala · Mayor participación observada',
      },
      {
        title: 'Banco de prompts y análisis crítico',
        instruction:
          'Presentar un banco organizado de prompts utilizados durante el proceso y explicar cómo contribuyeron al análisis del incidente, la confrontación teórica y el diseño de la intervención pedagógica transformada.',
      },
    ],
  },
}

/** Clave con que se guarda la respuesta a la pregunta adicional número `index`. */
export function extraAnswerKey(index: number): string {
  return `guiding-${INCIDENT_STEPS.length + index}`
}

/**
 * Preguntas de un taller en el orden del formulario, con la clave donde queda
 * cada respuesta. La usa la revisión docente para rotular lo que se envió.
 */
export function getWorkshopQuestions(workshopId: string): { key: string; title: string }[] {
  const form = WORKSHOP_FORMS[workshopId]
  if (!form) return INCIDENT_STEPS.map((step) => ({ key: step.id, title: step.title }))

  const narrative = INCIDENT_STEPS.filter((step) => form.fields[step.id]).map((step) => ({
    key: step.id as string,
    title: form.fields[step.id]!.title,
  }))
  return [...narrative, ...form.extras.map((extra, index) => ({ key: extraAnswerKey(index), title: extra.title }))]
}

/**
 * Título con que el taller hace una pregunta: un paso del relato (el genérico
 * si el taller no lo renombra) o una pregunta propia (`guiding-N`).
 */
export function getStepTitle(workshopId: string, step: HintStep): string {
  const asked = getWorkshopQuestions(workshopId).find((question) => question.key === step)
  if (asked) return asked.title
  // Paso del relato que el formulario del taller no pregunta.
  return INCIDENT_STEPS.find((info) => info.id === step)?.title ?? 'Pregunta adicional'
}
