/**
 * La propuesta de la IA nombra los pasos como los ve el estudiante en su taller.
 */

import { describe, expect, it } from '@jest/globals';

import { generateImpulse } from './impulseGenerator';

const TEXT = 'Durante la clase el docente y los estudiantes cambiaron la actividad planificada.';
const content = { context: '', description: TEXT, actors: TEXT, relevance: TEXT };

describe('títulos de los pasos en la justificación', () => {
  it('en el Taller 1 usa las preguntas de la ficha', () => {
    const { gradeJustification } = generateImpulse({ workshopId: 'workshop-1', attemptNumber: 1, content });

    expect(gradeJustification).toContain('¿Qué ocurrió?:');
    expect(gradeJustification).not.toContain('Descripción del hecho:');
  });
});
