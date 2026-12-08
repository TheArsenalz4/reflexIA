/**
 * Pruebas de la traducción de preguntas entre la API y el frontend: los
 * campos del relato cambian de nombre y las preguntas `guiding-N` no.
 */

import { describe, expect, it } from '@jest/globals';

import type { HintStep } from '../models/criticalIncident';
import { apiStepFrom, stepFromApi } from './apiSteps';

describe('apiSteps: nombres de las preguntas del taller', () => {
  it.each<[string, HintStep]>([
    ['contexto', 'context'],
    ['descripcion', 'description'],
    ['actores', 'actors'],
    ['relevancia', 'relevance'],
    ['guiding-4', 'guiding-4'],
    ['guiding-13', 'guiding-13'],
  ])('"%s" de la API es "%s" en el frontend, y al revés', (paso, step) => {
    expect(stepFromApi(paso)).toBe(step);
    expect(apiStepFrom(step)).toBe(paso);
  });

  it.each(['description', 'guiding-', 'guiding-x', 'otra'])(
    '"%s" no es una pregunta de la API',
    (paso) => {
      expect(stepFromApi(paso)).toBeNull();
    },
  );
});
