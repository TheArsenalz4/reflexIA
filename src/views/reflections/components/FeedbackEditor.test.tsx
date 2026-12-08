/**
 * Pruebas del editor de la revisión docente: cada orientación se rotula con
 * su pregunta del taller y, si la tiene, con el criterio de la rúbrica.
 *
 * El estado del hook `useReflectionReview` se reemplaza por uno fijo: el
 * editor solo dibuja lo que recibe.
 */

import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import type { AIFeedbackHint, RubricCriterionResult } from '../../../models/criticalIncident';
import type { UseReflectionReviewReturn } from '../hooks/useReflectionReview';
import FeedbackEditor from './FeedbackEditor';

/** Estado del hook con las orientaciones dadas y nada pendiente. */
function reviewWith(hints: AIFeedbackHint[]): UseReflectionReviewReturn {
  const noop = jest.fn();
  return {
    draftHints: hints,
    draftComment: 'Buen análisis.',
    draftGrade: '',
    parsedGrade: null,
    draftGradeNotes: '',
    gradeError: null,
    updateHintMessage: noop,
    removeHint: noop,
    updateComment: noop,
    updateGrade: noop,
    updateGradeNotes: noop,
    applySuggestedGrade: noop,
    discardChanges: noop,
    restoreProposal: noop,
    isDirty: false,
    differsFromProposal: false,
    emptyHintIds: [],
    isCommentEmpty: false,
    isGradeValid: false,
    isSaving: false,
    isValidating: false,
    canSave: false,
    canValidate: false,
    saveEdit: async () => {},
    validate: async () => {},
    notice: null,
    dismissNotice: noop,
  };
}

const RUBRIC: RubricCriterionResult[] = [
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

describe('FeedbackEditor: orientaciones con su pregunta y su criterio', () => {
  it('rotula una orientación guiding-N con su pregunta y el nombre de su criterio', () => {
    render(
      <FeedbackEditor
        review={reviewWith([
          { id: 'g1', step: 'guiding-7', criterion: 'causas', message: '¿Qué otra causa ves?' },
        ])}
        status="pending"
        workshopId="workshop-2"
        rubric={RUBRIC}
        onRequestValidate={() => {}}
      />,
    );

    expect(screen.getByRole('textbox', { name: 'Nivel analítico: causas' })).toHaveValue(
      '¿Qué otra causa ves?',
    );
    expect(screen.getByText('Criterio: Nivel analítico: causas')).toBeInTheDocument();
  });

  it('sin criterio, o sin rúbrica (formato antiguo), no muestra la línea del criterio', () => {
    render(
      <FeedbackEditor
        review={reviewWith([
          { id: 'p1', step: 'guiding-4', message: 'Sin criterio' },
          { id: 'g1', step: 'guiding-7', criterion: 'causas', message: 'Con criterio' },
        ])}
        status="pending"
        workshopId="workshop-2"
        onRequestValidate={() => {}}
      />,
    );

    expect(screen.getByRole('textbox', { name: '¿Qué planifiqué?' })).toBeInTheDocument();
    expect(screen.queryByText(/^Criterio:/)).not.toBeInTheDocument();
  });
});
