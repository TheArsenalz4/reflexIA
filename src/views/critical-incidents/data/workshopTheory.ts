/**
 * @module views/critical-incidents/data/workshopTheory
 *
 * Marco teórico y lecturas sugeridas de cada taller.
 *
 * Copiados sin cambios de los documentos de la profesora ("Taller 1" a
 * "Taller 4" y "Bibliografía para plataforma", recibidos el 30-11-2026).
 * No editar el contenido sin su visto bueno.
 */

import type { WorkshopTheory } from '../../../models/criticalIncident'

// Referencias en formato APA, tal como vienen en la bibliografía.
const BREVIS =
  'Brevis-Yéber, M., Mas-Torelló, O., & Ruiz-Bueno, C. (2022). Práctica docente reflexiva como estrategia para el fomento de las innovaciones en los centros escolares. Logos: Revista de Lingüística, Filosofía y Literatura, 32(2), 269–287. https://doi.org/10.15443/RL3216'
const COLE =
  'Cole, C., Hinchcliff, E. H., & Carling, R. C. (2022). Reflection as teachers: Our critical developments. Frontiers in Education, 7, 1037280. https://doi.org/10.3389/feduc.2022.1037280'
const DOMINGO =
  'Domingo, Á., & Gómez, M. V. (2014). La práctica reflexiva: Bases, modelos e instrumentos. Narcea.'
const HUMMES =
  'Hummes, V., & Seckel, M. J. (2024). Advancing teacher reflective competence: Integrating lesson study and didactic suitability criteria in training. Frontiers in Education, 9, 1331199. https://doi.org/10.3389/feduc.2024.1331199'
const PERRENOUD =
  'Perrenoud, P. (2004). Diez nuevas competencias para enseñar. Graó.'
const SCHON =
  'Schön, D. A. (1998). El profesional reflexivo: Cómo piensan los profesionales cuando actúan. Paidós. (Trabajo original publicado en 1983).'
const SUPHASRI =
  'Suphasri, P., & Chinokul, S. (2021). Reflective practice in teacher education: Issues, challenges, and considerations. PASAA: Journal of Language Teaching and Learning in Thailand, 62, 236–264. https://eric.ed.gov/?id=EJ1334998'

/** Marco teórico por taller, indexado por `workshopId`. */
export const WORKSHOP_THEORY: Record<string, WorkshopTheory> = {
  'workshop-1': {
    paragraphs: [
      'La reflexión sobre la práctica constituye una de las competencias fundamentales en la formación inicial docente, ya que permite a los futuros profesores analizar sus experiencias de enseñanza, comprender las decisiones que toman y proyectar mejoras para su desarrollo profesional. Desde la perspectiva de Schön (1998), los docentes construyen conocimiento profesional cuando reflexionan sobre situaciones complejas e inciertas de la práctica, transformando la experiencia en una oportunidad de aprendizaje. Este proceso implica pasar de la simple descripción de los acontecimientos a una comprensión más profunda de las causas, consecuencias y significados de la acción pedagógica.',
      'En este contexto, los incidentes críticos se convierten en un recurso privilegiado para promover la reflexión profesional, pues representan situaciones significativas que sorprenden, generan tensión o cuestionan las prácticas habituales del docente. Su análisis permite visibilizar creencias, emociones, decisiones y supuestos pedagógicos que frecuentemente permanecen implícitos (Domingo & Gómez, 2014). Asimismo, la práctica reflexiva favorece que los futuros docentes desarrollen una mirada crítica sobre su actuación y construyan respuestas más pertinentes frente a los desafíos educativos.',
      'Por otra parte, la reflexión pedagógica no solo contribuye al análisis de la experiencia, sino también a la innovación y mejora de la enseñanza. En este sentido, Brevis-Yéber, Mas-Torelló y Ruiz-Bueno (2022) señalan que la práctica docente reflexiva favorece la capacidad de los profesionales para cuestionar sus acciones, reinterpretar la realidad educativa y generar transformaciones en sus contextos de actuación. De este modo, la reflexión crítica se constituye en un elemento central para el desarrollo profesional docente y para la construcción de una enseñanza más consciente, fundamentada e innovadora.',
    ],
    readings: [SCHON, DOMINGO, BREVIS],
  },
  'workshop-2': {
    paragraphs: [
      'La práctica reflexiva implica ir más allá de la descripción de los acontecimientos para comprender las relaciones entre las acciones docentes, el contexto y sus efectos en el aprendizaje. De acuerdo con Schön (1998), los profesionales construyen conocimiento cuando analizan retrospectivamente sus decisiones y exploran las razones que explican lo ocurrido durante la acción, transformando experiencias concretas en oportunidades de aprendizaje profesional. En esta línea, Domingo y Gómez (2014) sostienen que la reflexión requiere interrogar la práctica para identificar contradicciones entre lo planificado y lo que efectivamente sucede, favoreciendo la comprensión de los factores que influyen en la enseñanza y la construcción de nuevas interpretaciones sobre la acción pedagógica. Este proceso permite avanzar desde una mirada centrada en los hechos hacia una comprensión más profunda de cómo interactúan las decisiones docentes, el contexto y las creencias profesionales en la construcción de experiencias de enseñanza y aprendizaje. Asimismo, Brevis-Yéber, Mas-Torelló y Ruiz-Bueno (2022) señalan que la práctica reflexiva promueve la innovación educativa al permitir que los docentes cuestionen sus interpretaciones iniciales, analicen evidencias y construyan respuestas más pertinentes frente a los desafíos de los contextos escolares. Por ello, la reflexión crítica no solo facilita la comprensión de la práctica, sino que también constituye una herramienta para su transformación y mejora continua.',
    ],
    readings: [SCHON, PERRENOUD, DOMINGO],
  },
  'workshop-3': {
    paragraphs: [
      'La reflexión profesional alcanza mayor profundidad cuando las experiencias vividas en la práctica son interpretadas a la luz de referentes teóricos que permiten comprender sus causas, significados e implicancias pedagógicas. La teoría no constituye un cuerpo de conocimientos separado de la práctica, sino una herramienta que ayuda a explicar, fundamentar y transformar las decisiones docentes. En este sentido, la confrontación entre experiencia y teoría favorece que los futuros profesores superen interpretaciones basadas únicamente en el sentido común y construyan explicaciones más rigurosas sobre los fenómenos educativos.',
      'Desde la perspectiva del profesional reflexivo, Schön (1998) plantea que el conocimiento docente se desarrolla cuando los profesionales analizan críticamente sus experiencias y las reinterpretan para comprender mejor su actuación. Por su parte, Perrenoud (2004) sostiene que la reflexión sobre la práctica permite desarrollar competencias profesionales orientadas a enfrentar situaciones complejas e inciertas, transformando la experiencia en aprendizaje profesional. En la misma línea, Domingo y Gómez (2014) señalan que la práctica reflexiva requiere dialogar con marcos conceptuales que ayuden a comprender las situaciones vividas desde múltiples perspectivas y no únicamente desde percepciones personales.',
      'La confrontación teórica favorece además la articulación entre teoría y práctica, permitiendo fundamentar decisiones pedagógicas y proyectar alternativas de acción más pertinentes. Brevis-Yéber, Mas-Torelló y Ruiz-Bueno (2022) destacan que los procesos reflexivos sustentados en evidencia y teoría favorecen la innovación educativa, ya que permiten cuestionar interpretaciones iniciales, revisar supuestos profesionales y generar respuestas más ajustadas a las necesidades de los contextos escolares. Asimismo, la reflexión se enriquece cuando incorpora el diálogo con otros, ya que las perspectivas de pares permiten contrastar interpretaciones, ampliar puntos de vista y desafiar explicaciones construidas exclusivamente desde la experiencia individual. La retroalimentación entre compañeros favorece la construcción colectiva de conocimiento profesional, ayudando a identificar aspectos que pueden pasar inadvertidos para el propio docente y promoviendo una comprensión más compleja de la práctica.',
      'Por ello, comprender una experiencia mediante conceptos teóricos y contrastarla con las perspectivas de otros constituye un paso fundamental para avanzar desde la reflexión sobre la práctica hacia la transformación consciente de la enseñanza. De este modo, la confrontación entre experiencia, teoría y diálogo profesional permite construir análisis más profundos, fundamentar mejor las decisiones pedagógicas y proyectar acciones de mejora sustentadas en evidencia y reflexión crítica.',
    ],
    readings: [HUMMES, SUPHASRI, BREVIS],
  },
  'workshop-4': {
    paragraphs: [
      'La reflexión profesional alcanza su mayor potencial cuando se transforma en acción. Comprender un problema pedagógico no garantiza por sí mismo la mejora de la práctica; resulta necesario traducir los aprendizajes obtenidos mediante la reflexión en decisiones concretas que permitan modificar la enseñanza. En este sentido, la práctica reflexiva no concluye con el análisis de la experiencia, sino que culmina cuando los docentes utilizan dicho conocimiento para proyectar nuevas formas de actuación profesional y desarrollar intervenciones más pertinentes, fundamentadas y contextualizadas.',
      'Schön (1998) plantea que los profesionales desarrollan conocimiento a partir de la reflexión sobre su propia acción, utilizando las experiencias pasadas para orientar decisiones futuras. De forma complementaria, Perrenoud (2004) sostiene que una de las competencias centrales de la profesión docente consiste en regular la propia práctica y adaptar las decisiones pedagógicas de acuerdo con las necesidades reales de los estudiantes y los contextos educativos. Por su parte, Domingo y Gómez (2014) señalan que la práctica reflexiva alcanza niveles más profundos cuando los docentes son capaces de transformar sus interpretaciones en propuestas concretas de mejora, revisando críticamente sus creencias, analizando evidencias y construyendo nuevas respuestas frente a los desafíos de la enseñanza.',
      'Asimismo, Brevis-Yéber, Mas-Torelló y Ruiz-Bueno (2022) destacan que la reflexión crítica favorece la innovación educativa al permitir que los docentes cuestionen sus prácticas habituales y diseñen alternativas fundamentadas orientadas a la mejora continua. Desde esta perspectiva, la transformación de la práctica supone que el futuro docente sea capaz de utilizar los aprendizajes construidos a lo largo del proceso reflexivo para proyectar cambios viables y significativos en su actuación profesional. Por ello, el plan de mejora representa el cierre del ciclo iniciado con la identificación y análisis del incidente crítico, ya que permite convertir la comprensión de la experiencia en acciones concretas orientadas al fortalecimiento de los procesos de enseñanza y aprendizaje.',
    ],
    readings: [PERRENOUD, COLE, BREVIS],
  },
}
