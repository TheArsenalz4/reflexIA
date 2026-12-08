/**
 * Pruebas de la propuesta de la IA en la revisión docente: cada pista se
 * muestra bajo la pregunta del taller a la que apunta.
 */

import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';

import type { AIFeedback } from '../../../models/criticalIncident';
import AIPreviewBox from './AIPreviewBox';

/** Propuesta de la IA para el Taller 2, salvo lo que se cambie. */
function proposal(extra: Partial<AIFeedback> = {}): AIFeedback {
  return {
    id: '90',
    workshopId: 'workshop-2',
    attemptNumber: 1,
    hints: [],
    generalComment: 'Buen comienzo.',
    suggestedGrade: 4.8,
    gradeJustification: 'Justificación',
    createdAt: '2026-12-08T15:30:00-03:00',
    ...extra,
  };
}

/** El bloque de pistas que tiene el título dado. */
function hintBlock(title: string) {
  return screen.getByRole('heading', { name: title }).parentElement!;
}

describe('AIPreviewBox: pistas por pregunta', () => {
  it('muestra una pista guiding-N bajo su pregunta del taller', () => {
    render(
      <AIPreviewBox
        feedback={proposal({
          hints: [{ id: 'g1', step: 'guiding-7', message: '¿Qué causas identificas?' }],
        })}
      />,
    );

    expect(within(hintBlock('Nivel analítico: causas')).getByText('¿Qué causas identificas?'))
      .toBeInTheDocument();
  });

  it('una pista sobre una pregunta que el taller no tiene queda en "Otras orientaciones"', () => {
    render(
      <AIPreviewBox
        feedback={proposal({ hints: [{ id: 'c1', step: 'context', message: '¿Cómo era el curso?' }] })}
      />,
    );

    expect(within(hintBlock('Otras orientaciones')).getByText('¿Cómo era el curso?'))
      .toBeInTheDocument();
  });
});
