/**
 * Pruebas de la agrupación de pistas por pregunta del taller.
 */

import { describe, expect, it } from '@jest/globals';

import type { AIFeedbackHint } from '../models/criticalIncident';
import { groupHintsByQuestion, OTHER_HINTS_KEY } from './hintGroups';

const QUESTIONS = [
  { key: 'description', title: '¿Qué ocurrió?' },
  { key: 'guiding-4', title: '¿Qué emociones generó?' },
  { key: 'guiding-5', title: '¿Qué querían los estudiantes?' },
];

const hint = (id: string, step: AIFeedbackHint['step']): AIFeedbackHint => ({
  id,
  step,
  message: `Pista ${id}`,
});

describe('groupHintsByQuestion', () => {
  it('agrupa en el orden del formulario y omite las preguntas sin pistas', () => {
    const groups = groupHintsByQuestion(
      [hint('a', 'guiding-4'), hint('b', 'description'), hint('c', 'guiding-4')],
      QUESTIONS,
    );

    expect(groups.map((group) => [group.title, group.hints.map((h) => h.id)])).toEqual([
      ['¿Qué ocurrió?', ['b']],
      ['¿Qué emociones generó?', ['a', 'c']],
    ]);
  });

  it('deja al final las pistas de preguntas que el formulario no tiene', () => {
    const groups = groupHintsByQuestion([hint('a', 'context'), hint('b', 'guiding-5')], QUESTIONS);

    expect(groups.map((group) => group.key)).toEqual(['guiding-5', OTHER_HINTS_KEY]);
    expect(groups[1]).toMatchObject({ title: 'Otras orientaciones', hints: [{ id: 'a' }] });
  });

  it('sin pistas no hay grupos', () => {
    expect(groupHintsByQuestion([], QUESTIONS)).toEqual([]);
  });
});
