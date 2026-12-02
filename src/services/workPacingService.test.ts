import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { workPacingService } from './workPacingService';
import { setToken } from './session';

interface ApiWorkshop {
  id: number;
  numero: number;
  fecha_limite: string | null;
  intentos_maximos: number;
}

interface ApiCall {
  method: string;
  path: string;
  body: Record<string, unknown> | undefined;
}

let workshops: ApiWorkshop[] = [];
let calls: ApiCall[] = [];
let failNextPatchFor: number | null = null;

const fetchMock = jest.fn(async (url: string, init: RequestInit = {}) => {
  const method = init.method ?? 'GET';
  const path = url.replace('http://api.test/api', '');
  const body = init.body ? (JSON.parse(init.body as string) as Record<string, unknown>) : undefined;
  calls.push({ method, path, body });

  if (method === 'GET') {
    return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(workshops)) };
  }

  const match = /^\/talleres\/(\d+)\/$/.exec(path);
  const workshop = workshops.find((item) => item.id === Number(match?.[1]));
  if (!workshop) {
    return {
      ok: false,
      status: 404,
      json: async () => ({ error: 'no_encontrado', mensaje: 'Taller no encontrado.' }),
    };
  }
  if (workshop.numero === failNextPatchFor) {
    failNextPatchFor = null;
    return {
      ok: false,
      status: 400,
      json: async () => ({ error: 'validacion', mensaje: 'No se pudo guardar.' }),
    };
  }

  Object.assign(workshop, body);
  return { ok: true, status: 200, json: async () => ({ ...workshop }) };
});

globalThis.fetch = fetchMock as unknown as typeof fetch;

beforeEach(() => {
  process.env.VITE_API_URL = 'http://api.test/api';
  setToken('token');
  localStorage.clear();
  calls = [];
  failNextPatchFor = null;
  workshops = [1, 2, 3, 4].map((numero) => ({
    id: 10 + numero,
    numero,
    fecha_limite: null,
    intentos_maximos: 3,
  }));
  fetchMock.mockClear();
});

describe('configuración de plazos contra la API', () => {
  it('lee talleres desde el servidor y no usa copias locales obsoletas', async () => {
    workshops[0].fecha_limite = '2026-12-15';
    workshops[0].intentos_maximos = 2;
    localStorage.setItem(
      'reflexia_work_pacing',
      JSON.stringify({
        overrides: {
          'workshop-1': { deadline: '2020-01-01', maxAttempts: 1 },
          'theory-quiz': { deadline: null, maxAttempts: 2 },
        },
        updatedAt: '2026-12-01T10:00:00.000Z',
      }),
    );

    const config = await workPacingService.fetchConfig();

    expect(config.overrides['workshop-1']).toEqual({
      deadline: '2026-12-15',
      maxAttempts: 2,
    });
    expect(config.overrides['theory-quiz']).toEqual({ deadline: null, maxAttempts: 2 });
    expect(calls).toEqual([{ method: 'GET', path: '/talleres/', body: undefined }]);
  });

  it('guarda los cambios con PATCH y devuelve los valores confirmados por la API', async () => {
    const config = await workPacingService.saveConfig({
      'workshop-2': { deadline: '2026-12-20', maxAttempts: 2 },
    });

    expect(calls).toContainEqual({
      method: 'PATCH',
      path: '/talleres/12/',
      body: { fecha_limite: '2026-12-20', intentos_maximos: 2 },
    });
    expect(config.overrides['workshop-2']).toEqual({
      deadline: '2026-12-20',
      maxAttempts: 2,
    });
    expect(workshops[1]).toMatchObject({ fecha_limite: '2026-12-20', intentos_maximos: 2 });
  });

  it('revierte los PATCH anteriores si falla una actualización posterior', async () => {
    failNextPatchFor = 2;

    await expect(
      workPacingService.saveConfig({
        'workshop-1': { deadline: '2026-12-10', maxAttempts: 2 },
        'workshop-2': { deadline: '2026-12-20', maxAttempts: 2 },
      }),
    ).rejects.toThrow('No se pudo guardar.');

    expect(workshops[0]).toMatchObject({ fecha_limite: null, intentos_maximos: 3 });
    expect(calls.filter((call) => call.method === 'PATCH').map((call) => call.path)).toEqual([
      '/talleres/11/',
      '/talleres/12/',
      '/talleres/12/',
      '/talleres/11/',
    ]);
  });

  it('restablece talleres en el servidor y elimina el ajuste local del marco teórico', async () => {
    workshops.forEach((workshop) => {
      workshop.fecha_limite = '2026-12-15';
      workshop.intentos_maximos = 2;
    });
    localStorage.setItem(
      'reflexia_work_pacing',
      JSON.stringify({ overrides: { 'theory-quiz': { deadline: null, maxAttempts: 2 } } }),
    );

    const config = await workPacingService.resetConfig();

    expect(calls.filter((call) => call.method === 'PATCH')).toHaveLength(4);
    expect(workshops.every((workshop) => workshop.fecha_limite === null && workshop.intentos_maximos === 3))
      .toBe(true);
    expect(config.overrides['theory-quiz']).toBeUndefined();
    expect(localStorage.getItem('reflexia_work_pacing')).toBeNull();
  });

  it('rechaza valores fuera de rango antes de llamar a la API', async () => {
    await expect(
      workPacingService.saveConfig({
        'workshop-1': { deadline: null, maxAttempts: 4 },
      }),
    ).rejects.toMatchObject({ code: 'invalid-attempts' });

    expect(calls).toEqual([]);
  });
});
