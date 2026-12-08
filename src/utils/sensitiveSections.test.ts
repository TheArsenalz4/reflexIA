/**
 * Pruebas del texto completo de la revisión de datos sensibles y de cómo se
 * ubican en él los hallazgos del backend, que vienen por pregunta.
 */

import { describe, expect, it } from '@jest/globals';

import type { SensitiveFinding, SensitiveSection } from '../models/sensitiveData';
import { flagSections, joinSections, placeFindings } from './sensitiveSections';

const SECTIONS: SensitiveSection[] = [
  { key: 'description', title: '¿Qué ocurrió?', text: 'Después mikzulat se negó.' },
  { key: 'guiding-4', title: '¿Qué sentí?', text: 'Frustración con la Coni.' },
];

/** Un hallazgo del backend, salvo lo que se cambie. */
function finding(extra: Partial<SensitiveFinding>): SensitiveFinding {
  return {
    key: 'description',
    word: 'mikzulat',
    startIndex: 8,
    endIndex: 16,
    category: 'student_name',
    source: 'ai',
    ...extra,
  };
}

describe('joinSections', () => {
  it('une "Título:\\nrespuesta" con una línea en blanco y anota dónde empieza cada respuesta', () => {
    const joined = joinSections(SECTIONS);

    expect(joined.text).toBe(
      '¿Qué ocurrió?:\nDespués mikzulat se negó.\n\n¿Qué sentí?:\nFrustración con la Coni.',
    );
    expect(joined.text.slice(joined.starts['guiding-4'])).toBe('Frustración con la Coni.');
  });
});

describe('placeFindings', () => {
  const joined = joinSections(SECTIONS);
  const marked = (start: number, end: number) => joined.text.slice(start, end);

  it('lleva cada hallazgo de su pregunta al texto completo', () => {
    const words = placeFindings(
      [finding({ key: 'guiding-4', word: 'Coni', startIndex: 19, endIndex: 23 }), finding({})],
      SECTIONS,
      joined,
    );

    expect(words.map((word) => marked(word.startIndex, word.endIndex))).toEqual(['mikzulat', 'Coni']);
    expect(words[0].category).toBe('student_name');
  });

  it('si la posición no coincide, busca el fragmento en su pregunta', () => {
    const [word] = placeFindings([finding({ startIndex: 0, endIndex: 8 })], SECTIONS, joined);

    expect(marked(word.startIndex, word.endIndex)).toBe('mikzulat');
  });

  it('descarta lo que no aparece o es de una pregunta desconocida', () => {
    expect(
      placeFindings(
        [finding({ word: 'Benjita' }), finding({ key: 'guiding-9' })],
        SECTIONS,
        joined,
      ),
    ).toEqual([]);
  });

  it('no deja hallazgos superpuestos', () => {
    const words = placeFindings(
      [finding({}), finding({ word: 'mikz', startIndex: 8, endIndex: 12 })],
      SECTIONS,
      joined,
    );

    expect(words).toHaveLength(1);
    expect(words[0].word).toBe('mikzulat');
  });
});

describe('flagSections', () => {
  const joined = joinSections(SECTIONS);

  it('entrega solo las preguntas con datos, con las posiciones dentro de su respuesta', () => {
    const words = placeFindings(
      [finding({ key: 'guiding-4', word: 'Coni', startIndex: 19, endIndex: 23 })],
      SECTIONS,
      joined,
    );

    const flagged = flagSections(words, SECTIONS, joined);

    expect(flagged).toEqual([
      {
        key: 'guiding-4',
        title: '¿Qué sentí?',
        text: 'Frustración con la Coni.',
        words: [{ word: 'Coni', startIndex: 19, endIndex: 23, category: 'student_name' }],
      },
    ]);
  });

  it('sin datos no hay preguntas que mostrar', () => {
    expect(flagSections([], SECTIONS, joined)).toEqual([]);
  });
});
