/**
 * Pruebas del título de cada pregunta del taller, que usa la revisión
 * docente para rotular las pistas.
 */

import { describe, expect, it } from '@jest/globals';

import type { HintStep } from '../../../models/criticalIncident';
import { getStepTitle } from './workshopForms';

describe('getStepTitle', () => {
  it.each<[string, HintStep, string]>([
    ['workshop-1', 'description', '¿Qué ocurrió?'],
    ['workshop-1', 'guiding-4', '¿Qué emociones generó? ¿Qué sentí?'],
    ['workshop-2', 'guiding-7', 'Nivel analítico: causas'],
    // El Taller 1 no pregunta el contexto: queda el título genérico.
    ['workshop-1', 'context', 'Contexto'],
    ['workshop-2', 'guiding-40', 'Pregunta adicional'],
  ])('en %s, "%s" se titula "%s"', (workshopId, step, title) => {
    expect(getStepTitle(workshopId, step)).toBe(title);
  });
});
