/**
 * El estudiante recibe la plantilla por defecto del taller. La estructura
 * configurable llega con B-9: hasta entonces no se puede guardar.
 */

import { describe, expect, it } from '@jest/globals';

import { workshopStructureService } from './workshopStructureService';

describe('fetchStudentConfiguration', () => {
  it('entrega la plantilla por defecto', async () => {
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

describe('saveConfiguration', () => {
  it('avisa que todavía no se puede guardar', async () => {
    const configuration = await workshopStructureService.fetchConfiguration('workshop-1');

    await expect(workshopStructureService.saveConfiguration(configuration)).rejects.toThrow(
      'B-9',
    );
  });
});
