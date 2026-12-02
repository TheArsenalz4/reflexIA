import { describe, expect, it } from '@jest/globals';

import { localSensitiveDataService } from './localSensitiveDataService';

describe('verificación local de datos sensibles', () => {
  it('detecta nombres vinculados a roles, nombres de establecimientos y datos de contacto', async () => {
    const text =
      'Estudiante Ana Pérez participó en la Escuela República de Chile. La Profesora Guía Marcela Soto respondió. Contacto: ana@example.cl';

    const result = await localSensitiveDataService.detectSensitiveData(text);

    expect(result.hasSensitiveData).toBe(true);
    expect(result.detectedWords.map(({ word, category }) => [word, category])).toEqual([
      ['Ana Pérez', 'student_name'],
      ['República de Chile', 'school_name'],
      ['Marcela Soto', 'teacher_name'],
      ['ana@example.cl', 'other_pii'],
    ]);
  });

  it('no marca etiquetas genéricas usadas para anonimizar el relato', async () => {
    const result = await localSensitiveDataService.detectSensitiveData(
      'La Estudiante A conversó con el Docente B en la sala.',
    );

    expect(result).toMatchObject({ detectedWords: [], hasSensitiveData: false });
  });

  it('cancela el análisis local cuando se aborta la señal', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      localSensitiveDataService.detectSensitiveData('Un texto de prueba', controller.signal),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });
});
