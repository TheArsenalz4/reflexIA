/**
 * Pruebas del hook de "El Impulso": cuándo se puede pedir según el largo de
 * las respuestas, en todas las preguntas del taller.
 *
 * El servicio se reemplaza con `jest.mock` (la función simulada empieza con
 * "mock" porque Jest sube el reemplazo al inicio del archivo): el taller no
 * tiene intentos anteriores.
 */

import { describe, expect, it, jest } from '@jest/globals';
import { renderHook, waitFor } from '@testing-library/react';

import type { WorkshopAttempt } from '../../../models/criticalIncident';
import { useImpulse, type UseImpulseParams } from './useImpulse';

const mockGetAttempts = jest.fn(async (): Promise<WorkshopAttempt[]> => []);

jest.mock('../../../services/criticalIncidentService', () => ({
  criticalIncidentService: { getAttempts: () => mockGetAttempts() },
}));

const LONG = 'Texto suficientemente largo para poder pedir un impulso a la inteligencia.';
const EMPTY_VALUES = { context: '', description: '', actors: '', relevance: '' };

/** Respuestas largas a las preguntas guiding-4 a guiding-13 (Taller 2). */
const WORKSHOP_2_ANSWERS = Object.fromEntries(
  Array.from({ length: 10 }, (_, index) => [`guiding-${index + 4}`, LONG]),
);

/** Monta el hook con la revisión de privacidad aprobada, salvo lo que se cambie. */
async function renderImpulse(params: Partial<UseImpulseParams>) {
  const hook = renderHook(() =>
    useImpulse({
      workshopId: 'workshop-2',
      values: EMPTY_VALUES,
      answers: WORKSHOP_2_ANSWERS,
      maxAttempts: 3,
      hasSensitiveData: false,
      hasPassedSensitiveCheck: true,
      saveDraft: async () => {},
      ...params,
    }),
  );
  await waitFor(() => expect(hook.result.current.isLoadingAttempts).toBe(false));
  return hook.result;
}

describe('useImpulse: mínimo de caracteres en todas las preguntas', () => {
  it('con todas las preguntas del Taller 2 desarrolladas se puede pedir', async () => {
    const result = await renderImpulse({});

    expect(result.current.questions).toHaveLength(10);
    expect(result.current.shortSteps).toEqual([]);
    expect(result.current.canRequest).toBe(true);
  });

  it('una pregunta guiding-N corta impide pedir y se nombra en el motivo', async () => {
    const result = await renderImpulse({
      answers: { ...WORKSHOP_2_ANSWERS, 'guiding-7': 'Corta' },
    });

    expect(result.current.canRequest).toBe(false);
    expect(result.current.shortSteps.map((step) => step.id)).toEqual(['guiding-7']);
    expect(result.current.blockedReason).toBe(
      'Para pedir un impulso, cada respuesta necesita al menos 50 caracteres. ' +
        'Falta desarrollar: Nivel analítico: causas.',
    );
  });

  it('con las preguntas del asistente revisa el relato y las propias, con sus títulos', async () => {
    const result = await renderImpulse({
      workshopId: 'workshop-1',
      values: { ...EMPTY_VALUES, description: LONG, actors: LONG, relevance: LONG },
      answers: { 'guiding-4': LONG },
      steps: [
        { id: 'description', title: '¿Qué ocurrió?' },
        { id: 'guiding-4', title: '¿Qué emociones generó?' },
        { id: 'guiding-5', title: '¿Qué querían los estudiantes?' },
      ],
    });

    expect(result.current.shortSteps.map((step) => step.title)).toEqual([
      '¿Qué querían los estudiantes?',
    ]);
  });
});
