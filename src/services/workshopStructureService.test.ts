/**
 * F-6: el estudiante recibe la plantilla por defecto del taller, sin leer
 * Firestore (la estructura configurable llega con B-9).
 */

import { describe, expect, it } from '@jest/globals';

import { workshopStructureService } from './workshopStructureService';

describe('fetchStudentConfiguration', () => {
  it('entrega la plantilla por defecto sin depender de Firestore', async () => {
    const configuration = await workshopStructureService.fetchStudentConfiguration('workshop-2');

    expect(configuration.workshopId).toBe('workshop-2');
    expect(configuration.evaluationType).toBe('text');
    expect(configuration.formSchema.questions).toEqual([]);
  });

  it('rechaza un taller que no existe', async () => {
    await expect(workshopStructureService.fetchStudentConfiguration('workshop-9')).rejects.toThrow(
      'no es válido',
    );
  });
});
