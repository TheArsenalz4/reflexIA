/**
 * Pruebas del detector de datos sensibles: reglas locales primero y, si no
 * encuentran nada, la revisión con IA del backend.
 *
 * La revisión del backend se reemplaza con `jest.mock` (la función simulada
 * empieza con "mock" porque Jest sube el reemplazo al inicio del archivo);
 * las reglas locales son las reales.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react';

import type { SensitiveReviewResult, SensitiveSection } from '../../../models/sensitiveData';
import { useSensitiveDataDetector } from './useSensitiveDataDetector';

const mockReview = jest.fn(
  async (_workshopId: string, _sections: SensitiveSection[]): Promise<SensitiveReviewResult> => ({
    status: 'complete',
    findings: [],
    message: null,
  }),
);

jest.mock('../../../services/criticalIncidentService', () => ({
  criticalIncidentService: {
    reviewSensitiveData: (workshopId: string, sections: SensitiveSection[]) =>
      mockReview(workshopId, sections),
  },
}));

const SECTIONS: SensitiveSection[] = [
  { key: 'description', title: '¿Qué ocurrió?', text: 'Después mikzulat se negó a trabajar.' },
  { key: 'guiding-4', title: '¿Qué sentí?', text: 'Sentí frustración.' },
];

/** Monta el hook del Taller 1 y revisa las secciones dadas. */
async function analyze(sections: SensitiveSection[]) {
  const { result } = renderHook(() => useSensitiveDataDetector('workshop-1'));
  await act(() => result.current.analyze(sections));
  return result;
}

beforeEach(() => {
  mockReview.mockClear();
});

describe('useSensitiveDataDetector: reglas locales y revisión con IA', () => {
  it('si las reglas locales encuentran algo, no llama al backend', async () => {
    const result = await analyze([
      { key: 'description', title: '¿Qué ocurrió?', text: 'El estudiante Martín se negó.' },
    ]);

    expect(mockReview).not.toHaveBeenCalled();
    expect(result.current.detectedWords.map((word) => word.word)).toEqual(['Martín']);
    expect(result.current.reviewedWithAI).toBe(false);
    // Lo de las reglas locales también queda en su pregunta.
    const [section] = result.current.flaggedSections;
    const [word] = section.words;
    expect(section.text.slice(word.startIndex, word.endIndex)).toBe('Martín');
  });

  it('si no, pide la revisión del backend y marca lo que encontró la IA en el texto completo', async () => {
    mockReview.mockResolvedValueOnce({
      status: 'complete',
      findings: [
        { key: 'description', word: 'mikzulat', startIndex: 8, endIndex: 16, category: 'student_name', source: 'ai' },
      ],
      message: null,
    });

    const result = await analyze(SECTIONS);

    expect(mockReview).toHaveBeenCalledWith('workshop-1', SECTIONS);
    const [word] = result.current.detectedWords;
    expect(result.current.analyzedText?.slice(word.startIndex, word.endIndex)).toBe('mikzulat');
    expect(result.current.hasSensitiveData).toBe(true);
    expect(result.current.reviewedWithAI).toBe(true);
    // Solo la pregunta con el dato, con su posición dentro de esa respuesta.
    expect(result.current.flaggedSections).toEqual([
      {
        key: 'description',
        title: '¿Qué ocurrió?',
        text: 'Después mikzulat se negó a trabajar.',
        words: [{ word: 'mikzulat', startIndex: 8, endIndex: 16, category: 'student_name' }],
      },
    ]);
  });

  it('sin hallazgos de la IA se puede confirmar la anonimización', async () => {
    const result = await analyze(SECTIONS);

    act(() => result.current.confirmAnonymization(true));

    expect(result.current.reviewedWithAI).toBe(true);
    expect(result.current.reviewNotice).toBeNull();
    expect(result.current.hasConfirmedAnonymization).toBe(true);
  });

  it('si la IA no revisó, muestra el aviso y deja confirmar igual', async () => {
    mockReview.mockResolvedValueOnce({ status: 'rules-only', findings: [], message: 'La IA no respondió.' });

    const result = await analyze(SECTIONS);
    act(() => result.current.confirmAnonymization(true));

    expect(result.current.reviewNotice).toBe('La IA no respondió.');
    expect(result.current.reviewedWithAI).toBe(false);
    expect(result.current.analysisError).toBeNull();
    expect(result.current.hasConfirmedAnonymization).toBe(true);
  });

  it('limpiar el resultado borra también el aviso', async () => {
    mockReview.mockResolvedValueOnce({ status: 'rules-only', findings: [], message: 'La IA no respondió.' });
    const result = await analyze(SECTIONS);

    act(() => result.current.clearResults());

    expect(result.current.reviewNotice).toBeNull();
    expect(result.current.hasAnalyzed).toBe(false);
  });
});
