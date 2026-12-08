/**
 * @module utils/hintGroups
 *
 * Agrupa las pistas de un impulso por la pregunta del taller a la que
 * apuntan, en el orden del formulario. La usan "El Impulso" del estudiante y
 * la revisión docente.
 */

import type { AIFeedbackHint } from '../models/criticalIncident';

/** Pistas de una pregunta, con el título que ve el usuario. */
export interface HintGroup {
  /** Clave de la pregunta, o `OTHER_HINTS_KEY` para las que no tienen pregunta. */
  key: string;
  title: string;
  hints: AIFeedbackHint[];
}

/** Clave del grupo de pistas cuya pregunta no está en el formulario. */
export const OTHER_HINTS_KEY = 'other';

/**
 * Agrupa las pistas según las preguntas del formulario (`key` y `title`, en
 * orden). Las preguntas sin pistas no aparecen. Las pistas sobre una pregunta
 * que el formulario no tiene van al final, en "Otras orientaciones", para no
 * perderlas.
 */
export function groupHintsByQuestion(
  hints: AIFeedbackHint[],
  questions: { key: string; title: string }[],
): HintGroup[] {
  const groups: HintGroup[] = questions
    .map(({ key, title }) => ({ key, title, hints: hints.filter((hint) => hint.step === key) }))
    .filter((group) => group.hints.length > 0);

  const known = new Set(questions.map((question) => question.key));
  const others = hints.filter((hint) => !known.has(hint.step));
  if (others.length > 0) {
    groups.push({ key: OTHER_HINTS_KEY, title: 'Otras orientaciones', hints: others });
  }
  return groups;
}
