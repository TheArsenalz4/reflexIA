/**
 * Pruebas de la propuesta de la IA en la revisión docente: cada pista se
 * muestra bajo la pregunta del taller a la que apunta, y la rúbrica por
 * niveles con el puntaje y la nota sugerida.
 */

import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { AIFeedback, RubricCriterionResult } from '../../../models/criticalIncident';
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

const RUBRIC: RubricCriterionResult[] = [
  {
    number: 1,
    key: 'secuencia',
    label: 'Nivel descriptivo: secuencia de los hechos',
    level: 4,
    levelName: 'Destacado',
    maxPoints: 4,
    justification: 'Ordena inicio, desarrollo y cierre.',
  },
  {
    number: 3,
    key: 'causas',
    label: 'Nivel analítico: causas',
    level: 2,
    levelName: 'Básico',
    maxPoints: 4,
    justification: 'Nombra una sola causa.',
  },
];

describe('AIPreviewBox: rúbrica por niveles', () => {
  it('muestra el puntaje, la nota sugerida y que la nota oficial la pone el docente', () => {
    render(<AIPreviewBox feedback={proposal({ rubricBreakdown: RUBRIC, score: 17, maxScore: 24 })} />);

    expect(screen.getByText('Puntaje de la rúbrica:').parentElement).toHaveTextContent(
      'Puntaje de la rúbrica: 17/24',
    );
    expect(screen.getByText('4.8')).toBeInTheDocument();
    expect(screen.getByText('La nota oficial la pone el docente')).toBeInTheDocument();
  });

  it('al abrir la rúbrica muestra el nivel con su nombre y la justificación de cada criterio', async () => {
    const user = userEvent.setup();
    render(<AIPreviewBox feedback={proposal({ rubricBreakdown: RUBRIC, score: 6, maxScore: 8 })} />);

    await user.click(
      screen.getByRole('button', { name: 'Ver el nivel propuesto en los 2 criterios de la rúbrica' }),
    );

    const criteria = screen.getAllByRole('listitem').filter((item) => item.closest('ol'));
    expect(criteria[1]).toHaveTextContent('3. Nivel analítico: causas');
    expect(criteria[1]).toHaveTextContent('Nivel 2 de 4 · Básico');
    expect(criteria[1]).toHaveTextContent('Nombra una sola causa.');
  });

  it('rotula cada pista con el nombre de su criterio', () => {
    render(
      <AIPreviewBox
        feedback={proposal({
          rubricBreakdown: RUBRIC,
          hints: [{ id: 'g1', step: 'guiding-7', criterion: 'causas', message: '¿Qué otra causa ves?' }],
        })}
      />,
    );

    expect(screen.getByText('Criterio: Nivel analítico: causas')).toBeInTheDocument();
  });

  it('con el formato antiguo, sin niveles, muestra la nota sin desglose ni puntaje', () => {
    render(
      <AIPreviewBox
        feedback={proposal({
          hints: [{ id: 'g1', step: 'guiding-7', criterion: 'causas', message: '¿Qué otra causa ves?' }],
        })}
      />,
    );

    expect(screen.getByText('4.8')).toBeInTheDocument();
    expect(screen.getByText('Justificación')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /criterios de la rúbrica/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Puntaje de la rúbrica/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Criterio:/)).not.toBeInTheDocument();
  });
});
