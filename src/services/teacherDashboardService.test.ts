/**
 * Pruebas de F-8 (panel docente): el avance sale de la API de Django.
 *
 * `fetch` se reemplaza por un servidor falso en memoria.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { setToken } from './session';
import { teacherDashboardService } from './teacherDashboardService';

let data: Record<string, unknown[]> = {};

globalThis.fetch = jest.fn(async (url: string) => ({
  ok: true,
  status: 200,
  json: async () => data[url.replace('http://api.test/api', '')] ?? [],
})) as unknown as typeof fetch;

const reflection = (extra: Record<string, unknown> = {}) => ({
  estudiante: 7,
  numero_taller: 1,
  estado: 'submitted',
  intentos_usados: 1,
  ...extra,
});

beforeEach(() => {
  process.env.VITE_API_URL = 'http://api.test/api';
  localStorage.clear();
  setToken('abc');
  data = {
    '/estudiantes/': [
      { id: 8, correo: 'luis@ucen.cl', nombre: '' },
      { id: 7, correo: 'ana@ucen.cl', nombre: 'Ana' },
    ],
    '/talleres/': [{ numero: 1, intentos_maximos: 2 }],
  };
});

/** Actividades de Ana: marco teórico y talleres 1 a 4. */
async function ana() {
  const { students } = await teacherDashboardService.fetchDashboard();
  return students.find((student) => student.email === 'ana@ucen.cl')!.activities;
}

describe('panel docente contra la API', () => {
  it('muestra a todos los estudiantes, también a quienes no tienen actividad', async () => {
    const { students } = await teacherDashboardService.fetchDashboard();

    expect(students.map((s) => [s.name, s.email])).toEqual([
      ['Ana', 'ana@ucen.cl'],
      [null, 'luis@ucen.cl'],
    ]);
    expect(students[1].activities).toHaveLength(5);
    expect(students[1].activities.every((a) => a.status === 'not-submitted')).toBe(true);
  });

  it('un trabajo enviado sin nota queda por revisar, con los intentos del servidor', async () => {
    data['/reflexiones/'] = [reflection()];

    const [, workshop1] = await ana();

    expect(workshop1).toMatchObject({
      isPendingReview: true,
      grade: null,
      attemptsUsed: 1,
      maxAttempts: 2,
    });
  });

  it('un borrador no cuenta como entregado', async () => {
    data['/reflexiones/'] = [reflection({ estado: 'draft' })];

    const [, workshop1] = await ana();

    expect(workshop1.isPendingReview).toBe(false);
  });

  it.each([
    [3.5, 'failed', 'failed'],
    [4.5, 'approved', 'approved'],
    [7, 'approved', 'excellent'],
  ])('con nota %s muestra el desempeño que corresponde', async (nota, resultado, status) => {
    data['/reflexiones/'] = [reflection()];
    data['/evaluaciones/'] = [{ estudiante: 7, numero_taller: 1, nota, resultado }];

    const [, workshop1] = await ana();

    expect(workshop1).toMatchObject({ grade: nota, status, isPendingReview: false });
  });

  it('toma el marco teórico de los intentos del cuestionario', async () => {
    data['/intentos-cuestionario/'] = [
      { estudiante: 7, nota: 3.0, aprobado: false },
      { estudiante: 7, nota: 5.5, aprobado: true },
      { estudiante: 8, nota: 7.0, aprobado: true },
    ];

    const [theory] = await ana();

    expect(theory).toMatchObject({ status: 'approved', grade: 5.5, attemptsUsed: 2 });
  });
});
