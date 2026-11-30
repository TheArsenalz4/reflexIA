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
let feedbacks: Record<string, unknown>[] = [];
let maxAttempts = 3;

/** Un impulso como lo entrega la API a un estudiante. */
function feedback(numero: number, extra: Record<string, unknown> = {}) {
  return {
    id: 90 + numero,
    reflexion: 5,
    propuesta_ia: `Comentario ${numero}`,
    detalle_ia: { pistas: [{ id: 'p1', paso: 'actores', mensaje: '¿Quién influyó?' }] },
    relato: { contexto: 'Aula' },
    numero_intento: numero,
    fecha: '2026-11-30T11:00:00-03:00',
    ...extra,
  };
}

/** Una reflexión como la entrega la API. */
function reflection(extra: Record<string, unknown> = {}) {
  return {
    id: 5,
    numero_taller: 1,
    contexto: '',
    descripcion: '',
    actores: '',
    relevancia: '',
    intentos_usados: 0,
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
  if (path === '/talleres/') data = [{ id: 11, numero: 1, intentos_maximos: maxAttempts }];
  if (path === '/retroalimentaciones/') data = feedbacks;
  if (method === 'POST') data = reflection(body);
  if (method === 'PATCH') data = reflection({ ...reflections[0], ...body });
  if (path.endsWith('/impulsos/')) {
    data = {
      retroalimentacion: feedback(1, { propuesta_ia: body.propuesta_ia }),
      intentos_usados: 1,
      intentos_maximos: maxAttempts,
    };
  }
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
  feedbacks = [];
  maxAttempts = 3;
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

describe('impulsos contra la API', () => {
  const LONG = 'Texto suficientemente largo para poder pedir un impulso a la inteligencia.';
  const REQUEST = {
    workshopId: 'workshop-1',
    context: LONG,
    description: LONG,
    actors: LONG,
    relevance: LONG,
  };

  it('guarda el impulso completo y devuelve los intentos del servidor', async () => {
    reflections = [reflection({ contexto: LONG })];

    const { attempt, workshop } = await criticalIncidentService.requestImpulse(REQUEST);

    const post = writes().find((call) => call.path === '/reflexiones/5/impulsos/')!;
    expect(post.body).toMatchObject({
      propuesta_ia: expect.any(String),
      detalle_ia: { pistas: expect.any(Array), nota_sugerida: expect.any(Number) },
    });
    // Primero se aseguran los textos y después se pide el impulso.
    expect(writes().map((call) => call.method)).toEqual(['PATCH', 'POST']);
    expect(attempt.attemptNumber).toBe(1);
    expect(workshop.attemptsUsed).toBe(1);
  }, 10_000);

  it('no pide el impulso si ya no quedan intentos', async () => {
    maxAttempts = 2;
    reflections = [reflection({ contexto: LONG, intentos_usados: 2 })];

    await expect(criticalIncidentService.requestImpulse(REQUEST)).rejects.toThrow(
      'Ya usaste los 2 intentos',
    );
    expect(writes()).toEqual([]);
  });

  it('arma el historial con los impulsos de la reflexión, en orden', async () => {
    reflections = [reflection({ contexto: 'Aula' })];
    feedbacks = [feedback(2), feedback(1), feedback(1, { id: 99, reflexion: 8 })];

    const attempts = await criticalIncidentService.getAttempts('workshop-1');

    expect(attempts.map((a) => a.attemptNumber)).toEqual([1, 2]);
    expect(attempts[0].feedback?.hints[0]).toMatchObject({ step: 'actors' });
    expect(attempts[0].content.context).toBe('Aula');
  });
});
