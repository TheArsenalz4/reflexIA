/**
 * Pruebas de F-6: los borradores del taller se guardan en `/reflexiones/`.
 *
 * `fetch` se reemplaza por un servidor falso en memoria y el aviso al panel
 * docente por una función vacía.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { criticalIncidentService } from './criticalIncidentService';
import { setCurrentUser, setToken } from './session';

interface Call {
  method: string;
  path: string;
  body: Record<string, unknown> | undefined;
}

let calls: Call[] = [];
let reflections: Record<string, unknown>[] = [];
let feedbacks: Record<string, unknown>[] = [];
let maxAttempts = 3;
let workshopDeadline: string | null = null;
/** `titulo` que entrega `/talleres/` para cada número de taller. */
let workshopTitle = (numero: number) => `Título oficial ${numero}`;
let evaluations: Record<string, unknown>[] = [];
/** false simula un servidor sin el campo `respuestas`: lo ignora y no lo devuelve. */
let storesAnswers = true;
/** Rechazo que devuelve `pedir-impulso/` (null si lo acepta). */
let impulseRejection: { status: number; error: string; mensaje: string } | null = null;
/** Respuesta de `revisar-datos/`: el cuerpo y su estado (200 si va bien). */
let review: { status: number; body: unknown } = { status: 200, body: {} };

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
    respuestas: {},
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
  if (path === '/talleres/') {
    data = [1, 2, 3, 4].map((numero) => ({
      id: 10 + numero,
      numero,
      titulo: workshopTitle(numero),
      fecha_limite: workshopDeadline,
      intentos_maximos: maxAttempts,
    }));
  }
  if (path === '/retroalimentaciones/') data = feedbacks;
  if (path === '/evaluaciones/') data = evaluations;
  if (method === 'POST' && path === '/reflexiones/') data = reflection(body);
  if (method === 'PATCH') data = reflection({ ...reflections[0], ...body });
  if (path.endsWith('/revisar-datos/')) {
    const { status, body: reviewBody } = review;
    return { ok: status < 400, status, json: async () => reviewBody };
  }
  if (path.endsWith('/pedir-impulso/')) {
    if (impulseRejection) {
      const { status, error, mensaje } = impulseRejection;
      return { ok: false, status, json: async () => ({ error, mensaje, campos: {} }) };
    }
    // El servidor evalúa, guarda el impulso y descuenta el intento.
    data = {
      retroalimentacion: feedback(1, {
        propuesta_ia: 'Tu relato es claro.',
        detalle_ia: {
          pistas: [{ id: 'g1', paso: 'guiding-4', criterio: 'emociones', mensaje: '¿Qué sentiste?' }],
        },
      }),
      intentos_usados: 1,
      intentos_maximos: maxAttempts,
    };
  }
  // Al pasar por JSON, un campo `undefined` desaparece de la respuesta.
  const json = JSON.stringify(data, (key, value) =>
    key === 'respuestas' && !storesAnswers ? undefined : value,
  );
  return { ok: true, status: method === 'POST' ? 201 : 200, json: async () => JSON.parse(json) };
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
  workshopDeadline = null;
  workshopTitle = (numero: number) => `Título oficial ${numero}`;
  storesAnswers = true;
  impulseRejection = null;
  review = { status: 200, body: { revision: 'completa', hallazgos: [], mensaje: null } };
  evaluations = [];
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
        body: { contexto: '', descripcion: '', actores: '', relevancia: '', respuestas: {} },
      },
    ]);
  });

  it('marca el taller en curso según las reflexiones del servidor', async () => {
    reflections = [reflection({ contexto: 'Aula' })];

    const { workshops } = await criticalIncidentService.fetchWorkshops();

    expect(workshops[0].status).toBe('in-progress');
    expect(workshops[1].status).toBe('locked');
  });

  it('usa la configuración de la API en la vista y conserva por separado los valores por defecto', async () => {
    maxAttempts = 2;
    workshopDeadline = '2026-12-15';

    const { workshops } = await criticalIncidentService.fetchWorkshops();
    const defaults = await criticalIncidentService.fetchWorkshopPacingDefaults();

    expect(workshops[0]).toMatchObject({
      topic: 'Título oficial 1',
      deadline: workshopDeadline,
      maxAttempts: 2,
    });
    expect(defaults[0]).toMatchObject({ deadline: null, maxAttempts: 3 });
  });

  it('el título es siempre "Taller N" y el tema sale del título de la API, sin repetirse', async () => {
    const { workshops } = await criticalIncidentService.fetchWorkshops();

    expect(workshops.map((workshop) => workshop.title)).toEqual([
      'Taller 1',
      'Taller 2',
      'Taller 3',
      'Taller 4',
    ]);
    expect(workshops[2].topic).toBe('Título oficial 3');
  });

  it('si la API trae el título vacío, queda el tema del documento de la profesora', async () => {
    workshopTitle = () => '  ';

    const { workshops } = await criticalIncidentService.fetchWorkshops();

    expect(workshops[2].topic).toBe('Confrontación teórica y con pares y/o docentes');
  });
});

describe('respuestas de los formularios y envío (B-10)', () => {
  const ANSWERS = { 'guiding-4': 'Lo que planifiqué' };
  const WITH_ANSWERS = { ...DRAFT, answers: ANSWERS };

  /** Copia local del borrador del taller 1. */
  const localDraft = () =>
    JSON.parse(localStorage.getItem('reflexia_incident_drafts:ana@ucen.cl')!)['workshop-1'];

  it('las envía al servidor y deja de guardarlas en el navegador', async () => {
    const draft = await criticalIncidentService.saveDraft(WITH_ANSWERS);

    expect(writes()[0].body).toMatchObject({ respuestas: ANSWERS });
    expect(draft.answers).toEqual(ANSWERS);
    expect(localDraft().answers).toBeUndefined();
  });

  it('las conserva en el navegador si el servidor no las guarda', async () => {
    storesAnswers = false;
    reflections = [reflection({ contexto: 'Aula' })];

    await criticalIncidentService.saveDraft(WITH_ANSWERS);

    expect(localDraft().answers).toEqual(ANSWERS);
    expect((await criticalIncidentService.getDraft('workshop-1'))?.answers).toEqual(ANSWERS);
  });

  it('recupera las respuestas del servidor aunque no haya copia local', async () => {
    reflections = [reflection({ respuestas: ANSWERS })];

    const draft = await criticalIncidentService.getDraft('workshop-1');

    expect(draft?.answers).toEqual(ANSWERS);
  });

  it('marca el taller en curso aunque solo tenga respuestas', async () => {
    reflections = [reflection({ respuestas: ANSWERS })];

    const { workshops } = await criticalIncidentService.fetchWorkshops();

    expect(workshops[0].status).toBe('in-progress');
  });

  it('enviar guarda lo escrito y después marca la reflexión como enviada', async () => {
    reflections = [reflection({ contexto: 'Aula' })];

    await criticalIncidentService.submitWork(WITH_ANSWERS);

    expect(writes().map((call) => call.body)).toEqual([
      expect.objectContaining({ respuestas: ANSWERS }),
      { estado: 'submitted' },
    ]);
  });

  it('no envía el trabajo si el servidor no puede guardar las respuestas', async () => {
    storesAnswers = false;
    reflections = [reflection({ contexto: 'Aula' })];

    await expect(criticalIncidentService.submitWork(WITH_ANSWERS)).rejects.toThrow(
      'todavía no puede recibir',
    );
    expect(writes().some((call) => call.body?.estado === 'submitted')).toBe(false);
  });
});

describe('nota del taller y desbloqueo (F-7)', () => {
  const grade = (nota: number) => ({
    numero_taller: 1,
    nota,
    resultado: nota >= 4 ? 'approved' : 'failed',
    fecha: '2026-11-30T15:00:00-03:00',
  });

  it.each([1, 3.9])('con %s el taller siguiente sigue bloqueado', async (nota) => {
    evaluations = [grade(nota)];

    const { workshops } = await criticalIncidentService.fetchWorkshops();

    expect(workshops[0]).toMatchObject({ status: 'completed', bestScore: nota });
    expect(workshops[1].status).toBe('locked');
  });

  it.each([4, 7])('con %s se abre solo el taller siguiente', async (nota) => {
    evaluations = [grade(nota)];

    const { workshops } = await criticalIncidentService.fetchWorkshops();

    expect(workshops[0]).toMatchObject({ status: 'completed', outcome: 'approved' });
    expect(workshops[1].status).toBe('available');
    expect(workshops[2].status).toBe('locked');
  });

  it('entrega el comentario y las observaciones que validó el docente', async () => {
    evaluations = [grade(6)];
    reflections = [reflection({ contexto: 'Aula' })];
    feedbacks = [
      feedback(1, {
        estado: 'validated',
        comentario_docente: 'Buen trabajo.',
        revision_docente: {
          pistas: [{ id: 'p1', paso: 'actores', mensaje: 'Precisa los roles.' }],
          notas_calificacion: 'Falta teoría.',
        },
      }),
    ];

    const result = await criticalIncidentService.getResult('workshop-1');

    expect(result).toMatchObject({ grade: 6, comment: 'Buen trabajo.', gradeNotes: 'Falta teoría.' });
    expect(result?.hints[0]).toMatchObject({ step: 'actors', message: 'Precisa los roles.' });
  });

  it('sin nota no hay resultado, aunque haya impulsos', async () => {
    reflections = [reflection({ contexto: 'Aula' })];
    feedbacks = [feedback(1)];

    expect(await criticalIncidentService.getResult('workshop-1')).toBeNull();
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
    answers: { 'guiding-4': LONG, 'guiding-5': LONG, 'guiding-6': LONG },
  };

  it('guarda lo escrito y pide el impulso con una sola llamada', async () => {
    reflections = [reflection({ contexto: LONG })];

    const { attempt, feedback: impulse, workshop } =
      await criticalIncidentService.requestImpulse(REQUEST);

    // Primero se guardan los textos y las respuestas; después, una sola llamada.
    expect(writes().map((call) => `${call.method} ${call.path}`)).toEqual([
      'PATCH /reflexiones/5/',
      'POST /reflexiones/5/pedir-impulso/',
    ]);
    expect(writes()[0].body).toMatchObject({ descripcion: LONG, respuestas: { 'guiding-4': LONG } });
    expect(writes()[1].body).toEqual({ confirmo_anonimizacion: true });
    expect(calls.some((call) => /generar-impulso|\/impulsos\//.test(call.path))).toBe(false);
    expect(impulse.generalComment).toBe('Tu relato es claro.');
    expect(impulse.hints[0]).toMatchObject({ step: 'guiding-4', criterion: 'emociones' });
    expect(attempt.attemptNumber).toBe(1);
    expect(workshop.attemptsUsed).toBe(1);
  });

  it('sin reflexión, la crea con las respuestas antes de pedir el impulso', async () => {
    await criticalIncidentService.requestImpulse(REQUEST);

    expect(writes().map((call) => `${call.method} ${call.path}`)).toEqual([
      'POST /reflexiones/',
      'POST /reflexiones/5/pedir-impulso/',
    ]);
    expect(writes()[0].body).toMatchObject({ taller: 11, respuestas: { 'guiding-4': LONG } });
  });

  it.each([
    [400, 'validacion', 'Para pedir el impulso, cada respuesta debe tener al menos 50 caracteres. Desarrolla más: "¿Qué sentí?".'],
    [400, 'datos_sensibles', 'En "¿Qué ocurrió?" parece haber el nombre de un estudiante. Anonimiza el texto y vuelve a pedir el impulso.'],
    [429, 'demasiadas_peticiones', 'Pediste muchos impulsos en poco tiempo. Vuelve a intentarlo más tarde.'],
    [503, 'ia_no_disponible', 'La IA está recibiendo muchas solicitudes. Vuelve a intentarlo en un minuto.'],
  ])('un %s %s muestra el mensaje del servidor tal cual', async (status, error, mensaje) => {
    reflections = [reflection({ contexto: LONG })];
    impulseRejection = { status, error, mensaje };

    await expect(criticalIncidentService.requestImpulse(REQUEST)).rejects.toThrow(mensaje);
  });

  it('exige 50 caracteres también en las preguntas propias del taller, sin llamar a la API', async () => {
    reflections = [reflection({ contexto: LONG })];

    await expect(
      criticalIncidentService.requestImpulse({
        ...REQUEST,
        answers: { 'guiding-4': LONG, 'guiding-5': 'Corta', 'guiding-6': '' },
      }),
    ).rejects.toThrow(
      'Desarrolla más: "¿Qué querían los estudiantes?", "Banco de prompts y análisis crítico".',
    );
    expect(writes()).toEqual([]);
  });

  it('en los talleres 2 a 4 exige el mínimo en cada pregunta guiding-N', async () => {
    const answers = Object.fromEntries(
      Array.from({ length: 10 }, (_, index) => [`guiding-${index + 4}`, LONG]),
    );

    await expect(
      criticalIncidentService.requestImpulse({
        workshopId: 'workshop-2',
        context: '',
        description: '',
        actors: '',
        relevance: '',
        answers: { ...answers, 'guiding-13': 'Corta' },
      }),
    ).rejects.toThrow('Desarrolla más: "Reflexión de mejora".');
    expect(writes()).toEqual([]);
  });

  it('no pide el impulso si ya no quedan intentos', async () => {
    maxAttempts = 2;
    reflections = [reflection({ contexto: LONG, intentos_usados: 2 })];

    await expect(criticalIncidentService.requestImpulse(REQUEST)).rejects.toThrow(
      'Ya usaste los 2 intentos',
    );
    expect(writes()).toEqual([]);
  });

  it('ubica las pistas sobre preguntas guiding-N y conserva el criterio', async () => {
    reflections = [reflection({ contexto: 'Aula' })];
    feedbacks = [
      feedback(1, {
        detalle_ia: {
          pistas: [
            { id: 'g1', paso: 'guiding-4', criterio: 'emociones', mensaje: '¿Qué sentiste?' },
            { id: 'p1', paso: 'descripcion', mensaje: '¿Qué pasó después?' },
            { id: 'x1', paso: 'otra-cosa', mensaje: 'Se descarta' },
          ],
        },
      }),
    ];

    const [attempt] = await criticalIncidentService.getAttempts('workshop-1');

    expect(attempt.feedback?.hints).toEqual([
      { id: 'g1', step: 'guiding-4', message: '¿Qué sentiste?', criterion: 'emociones' },
      { id: 'p1', step: 'description', message: '¿Qué pasó después?' },
    ]);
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

describe('revisión de datos sensibles con la IA (HU-05)', () => {
  const CHECK = 'Solo se revisaron los patrones habituales';
  const SECTIONS = [
    { key: 'description', text: 'Después mikzulat se negó a trabajar.' },
    { key: 'guiding-4', text: 'Sentí frustración.' },
    // El Taller 1 no pregunta el contexto, y `choice-` no es una pregunta del taller.
    { key: 'context', text: 'No se envía' },
    { key: 'choice-1', text: 'Tampoco' },
  ];

  it('envía solo las preguntas del taller, con las claves de la API, y traduce los hallazgos', async () => {
    review = {
      status: 200,
      body: {
        revision: 'completa',
        hallazgos: [
          { paso: 'descripcion', pregunta: '¿Qué ocurrió?', tipo: 'estudiante', fragmento: 'mikzulat', inicio: 8, fin: 16, origen: 'ia' },
          { paso: 'guiding-4', pregunta: '¿Qué emociones generó?', tipo: 'establecimiento', fragmento: 'X', inicio: 0, fin: 1, origen: 'reglas' },
        ],
        mensaje: null,
      },
    };

    const result = await criticalIncidentService.reviewSensitiveData('workshop-1', SECTIONS);

    expect(writes()).toEqual([
      {
        method: 'POST',
        path: '/talleres/11/revisar-datos/',
        body: { textos: { descripcion: 'Después mikzulat se negó a trabajar.', 'guiding-4': 'Sentí frustración.' } },
      },
    ]);
    expect(result).toEqual({
      status: 'complete',
      message: null,
      findings: [
        { key: 'description', word: 'mikzulat', startIndex: 8, endIndex: 16, category: 'student_name', source: 'ai' },
        { key: 'guiding-4', word: 'X', startIndex: 0, endIndex: 1, category: 'school_name', source: 'rules' },
      ],
    });
  });

  it('con solo_reglas entrega el aviso del servidor', async () => {
    review = { status: 200, body: { revision: 'solo_reglas', hallazgos: [], mensaje: 'La IA no respondió.' } };

    expect(await criticalIncidentService.reviewSensitiveData('workshop-1', SECTIONS)).toEqual({
      status: 'rules-only',
      findings: [],
      message: 'La IA no respondió.',
    });
  });

  it('con más de 15.000 caracteres no llama a la API y avisa del largo', async () => {
    const result = await criticalIncidentService.reviewSensitiveData('workshop-1', [
      { key: 'description', text: 'a'.repeat(9_000) },
      { key: 'actors', text: 'a'.repeat(6_001) },
    ]);

    expect(calls).toEqual([]);
    expect(result.status).toBe('rules-only');
    expect(result.message).toContain('Tus respuestas suman 15.001 caracteres');
    expect(result.message).toContain(CHECK);
  });

  it.each([
    [429, { error: 'demasiadas_peticiones', mensaje: 'Revisaste demasiadas veces seguidas. Vuelve a intentarlo en 5 minutos.', campos: {} }, 'Revisaste demasiadas veces seguidas. Vuelve a intentarlo en 5 minutos.'],
    [400, { error: 'validacion', mensaje: 'Revisa los datos enviados: hay campos con errores.', campos: { textos: ['Las respuestas suman 16000 caracteres y se revisan hasta 15000.'] } }, 'Las respuestas suman 16000 caracteres y se revisan hasta 15000.'],
  ])('un %s no bloquea: avisa con el mensaje del servidor', async (status, body, reason) => {
    review = { status, body };

    const result = await criticalIncidentService.reviewSensitiveData('workshop-1', SECTIONS);

    expect(result).toEqual({
      status: 'rules-only',
      findings: [],
      message: `No se pudo hacer la revisión con IA: ${reason} ${CHECK}: revisa tú mismo que no queden nombres de personas ni de establecimientos.`,
    });
  });

  it('con un 500 o sin conexión no bloquea: avisa con un texto general', async () => {
    review = { status: 500, body: { error: 'error_servidor', mensaje: 'Error interno.', campos: {} } };
    const failed = await criticalIncidentService.reviewSensitiveData('workshop-1', SECTIONS);

    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const offline = await criticalIncidentService.reviewSensitiveData('workshop-1', SECTIONS);

    for (const result of [failed, offline]) {
      expect(result.status).toBe('rules-only');
      expect(result.message).toBe(
        `No se pudo hacer la revisión con IA en este momento. ${CHECK}: revisa tú mismo que no queden nombres de personas ni de establecimientos.`,
      );
    }
  });
});
