/**
 * Pruebas de F-6: los borradores del taller se guardan en `/reflexiones/`.
 *
 * `fetch` se reemplaza por un servidor falso en memoria y el aviso al panel
 * docente por una función vacía.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { criticalIncidentService } from './criticalIncidentService';
import { setCurrentUser, setToken } from './session';

jest.mock('./studentProgressService', () => ({
  studentProgressService: { sync: jest.fn(async () => undefined) },
}));

interface Call {
  method: string;
  path: string;
  body: Record<string, unknown> | undefined;
}

let calls: Call[] = [];
let reflections: Record<string, unknown>[] = [];

/** Una reflexión como la entrega la API. */
function reflection(extra: Record<string, unknown> = {}) {
  return {
    id: 5,
    numero_taller: 1,
    contexto: '',
    descripcion: '',
    actores: '',
    relevancia: '',
    fecha_actualizacion: '2026-11-30T10:00:00-03:00',
    ...extra,
  };
}

const fetchMock = jest.fn(async (url: string, init: RequestInit = {}) => {
  const method = init.method ?? 'GET';
  const path = url.replace('http://api.test/api', '');
  const body = init.body ? JSON.parse(init.body as string) : undefined;
  calls.push({ method, path, body });

  let data: unknown = reflections;
  if (path === '/talleres/') data = [{ id: 11, numero: 1 }];
  if (method === 'POST') data = reflection(body);
  if (method === 'PATCH') data = reflection({ ...reflections[0], ...body });
  return { ok: true, status: method === 'POST' ? 201 : 200, json: async () => data };
});
globalThis.fetch = fetchMock as unknown as typeof fetch;

const DRAFT = {
  workshopId: 'workshop-1',
  context: 'Aula',
  description: 'Hecho',
  actors: 'Actores',
  relevance: 'Relevancia',
  currentStep: 'actors',
};

/** Peticiones que modifican datos. */
const writes = () => calls.filter((call) => call.method !== 'GET');

beforeEach(() => {
  process.env.VITE_API_URL = 'http://api.test/api';
  localStorage.clear();
  setToken('abc');
  setCurrentUser({ uid: 'ana@ucen.cl', id: 7, email: 'ana@ucen.cl', name: 'Ana' });
  calls = [];
  reflections = [];
});

describe('borradores contra la API', () => {
  it('crea la reflexión con el id del estudiante y del taller', async () => {
    const draft = await criticalIncidentService.saveDraft(DRAFT);

    expect(writes()).toEqual([
      {
        method: 'POST',
        path: '/reflexiones/',
        body: {
          estudiante: 7,
          taller: 11,
          contexto: 'Aula',
          descripcion: 'Hecho',
          actores: 'Actores',
          relevancia: 'Relevancia',
        },
      },
    ]);
    expect(draft.context).toBe('Aula');
    expect(draft.currentStep).toBe('actors');
  });

  it('modifica la reflexión que ya existe y no envía intentos ni estado', async () => {
    reflections = [reflection({ contexto: 'Antes' })];

    await criticalIncidentService.saveDraft(DRAFT);

    expect(writes()).toHaveLength(1);
    expect(writes()[0]).toMatchObject({ method: 'PATCH', path: '/reflexiones/5/' });
    expect(Object.keys(writes()[0].body!).sort()).toEqual(
      ['actores', 'contexto', 'descripcion', 'relevancia'],
    );
  });

  it('lee los textos del servidor y el paso actual del navegador', async () => {
    await criticalIncidentService.saveDraft(DRAFT);
    reflections = [reflection({ contexto: 'Desde el servidor' })];

    const draft = await criticalIncidentService.getDraft('workshop-1');

    expect(draft).toMatchObject({ context: 'Desde el servidor', currentStep: 'actors' });
  });

  it('no hay borrador si la reflexión está vacía o no existe', async () => {
    expect(await criticalIncidentService.getDraft('workshop-1')).toBeNull();
    reflections = [reflection()];
    expect(await criticalIncidentService.getDraft('workshop-1')).toBeNull();
  });

  it('descartar vacía los textos y nunca elimina la reflexión', async () => {
    reflections = [reflection({ contexto: 'Aula' })];

    await criticalIncidentService.clearDraft('workshop-1');

    expect(writes()).toEqual([
      {
        method: 'PATCH',
        path: '/reflexiones/5/',
        body: { contexto: '', descripcion: '', actores: '', relevancia: '' },
      },
    ]);
  });

  it('marca el taller en curso según las reflexiones del servidor', async () => {
    reflections = [reflection({ contexto: 'Aula' })];

    const { workshops } = await criticalIncidentService.fetchWorkshops();

    expect(workshops[0].status).toBe('in-progress');
    expect(workshops[1].status).toBe('locked');
  });
});
