/**
 * Pruebas del hook de "El Impulso": cuándo se puede pedir según el largo de
 * las respuestas, en todas las preguntas del taller, y cómo queda el impulso
 * anterior cuando un pedido falla.
 *
 * El servicio se reemplaza con `jest.mock` (las funciones simuladas empiezan
 * con "mock" porque Jest sube el reemplazo al inicio del archivo): por
 * defecto, el taller no tiene intentos anteriores.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react';

import type { WorkshopAttempt } from '../../../models/criticalIncident';
import { useImpulse, type UseImpulseParams } from './useImpulse';

const mockGetAttempts = jest.fn(async (): Promise<WorkshopAttempt[]> => []);
const mockRequestImpulse = jest.fn(async (): Promise<{ attempt: WorkshopAttempt }> => {
  throw new Error('Sin respuesta simulada.');
});

jest.mock('../../../services/criticalIncidentService', () => ({
  criticalIncidentService: {
    getAttempts: () => mockGetAttempts(),
    requestImpulse: () => mockRequestImpulse(),
  },
}));

beforeEach(() => {
  mockGetAttempts.mockReset();
  mockGetAttempts.mockImplementation(async () => []);
  mockRequestImpulse.mockReset();
});

/** Intento con su impulso, para los talleres que ya tienen uno. */
function attemptWithFeedback(attemptNumber: number): WorkshopAttempt {
  return {
    attemptNumber,
    workshopId: 'workshop-2',
    content: { context: '', description: '', actors: '', relevance: '' },
    feedback: {
      id: `feedback-${attemptNumber}`,
      workshopId: 'workshop-2',
      attemptNumber,
      hints: [],
      generalComment: `Impulso del intento ${attemptNumber}.`,
      createdAt: '2026-12-09T12:00:00Z',
    },
  } as unknown as WorkshopAttempt;
}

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

describe('useImpulse: impulso anterior cuando un pedido falla', () => {
  it('si el pedido falla, el impulso visible queda como el anterior', async () => {
    mockGetAttempts.mockImplementation(async () => [attemptWithFeedback(1)]);
    mockRequestImpulse.mockImplementation(async () => {
      throw new Error('Anonimiza el texto y vuelve a pedir el impulso.');
    });
    const result = await renderImpulse({});
    expect(result.current.isViewingPreviousImpulse).toBe(false);

    await act(() => result.current.requestImpulse());

    expect(result.current.requestError).toBe('Anonimiza el texto y vuelve a pedir el impulso.');
    expect(result.current.viewedAttemptNumber).toBe(1);
    expect(result.current.isViewingPreviousImpulse).toBe(true);
  });

  it('elegir un intento lo muestra como consulta y no como anterior', async () => {
    mockGetAttempts.mockImplementation(async () => [attemptWithFeedback(1)]);
    mockRequestImpulse.mockImplementation(async () => {
      throw new Error('Falló.');
    });
    const result = await renderImpulse({});
    await act(() => result.current.requestImpulse());

    act(() => result.current.viewAttempt(1));

    expect(result.current.isViewingPreviousImpulse).toBe(false);
  });

  it('si el pedido sale bien, se muestra el impulso nuevo', async () => {
    mockGetAttempts.mockImplementation(async () => [attemptWithFeedback(1)]);
    mockRequestImpulse.mockImplementationOnce(async () => {
      throw new Error('Falló.');
    });
    mockRequestImpulse.mockImplementationOnce(async () => ({ attempt: attemptWithFeedback(2) }));
    const result = await renderImpulse({});
    await act(() => result.current.requestImpulse());
    await waitFor(() => expect(result.current.isLoadingAttempts).toBe(false));

    await act(() => result.current.requestImpulse());

    expect(result.current.viewedAttemptNumber).toBe(2);
    expect(result.current.isViewingPreviousImpulse).toBe(false);
  });

  it('sin impulsos anteriores, un pedido fallido no muestra ninguno', async () => {
    mockRequestImpulse.mockImplementation(async () => {
      throw new Error('Falló.');
    });
    const result = await renderImpulse({});

    await act(() => result.current.requestImpulse());

    expect(result.current.isViewingPreviousImpulse).toBe(false);
  });
});
