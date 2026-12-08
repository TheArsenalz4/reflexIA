/**
 * Pruebas de F-7 (lectura): la revisión docente muestra los trabajos enviados
 * que entrega la API.
 *
 * `fetch` se reemplaza por un servidor falso en memoria.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { reflectionService } from './reflectionService';
import { setCurrentUser, setToken } from './session';

type Row = Record<string, unknown>;

let data: Record<string, Row[]> = {};
let writes: { method: string; path: string; body: Row }[] = [];
/** Ruta que debe fallar, para probar errores del servidor. */
let failing = '';

globalThis.fetch = jest.fn(async (url: string, init: RequestInit = {}) => {
  const method = init.method ?? 'GET';
  const path = url.replace('http://api.test/api', '');
  if (method === 'GET') return { ok: true, status: 200, json: async () => data[path] ?? [] };

  const body = JSON.parse(init.body as string) as Row;
  writes.push({ method, path, body });
  if (failing && path.startsWith(failing)) {
    return { ok: false, status: 400, json: async () => ({ mensaje: 'Falló' }) };
  }
  // El servidor falso recuerda lo escrito: crea o modifica la fila.
  const [, resource, id] = path.split('/');
  const rows = (data[`/${resource}/`] ??= []);
  if (method === 'POST') rows.push({ id: 100 + rows.length, comentario_docente: '', revision_docente: {}, detalle_ia: {}, numero_intento: null, fecha: '', ...body });
  else Object.assign(rows.find((row) => row.id === Number(id))!, body);
  return { ok: true, status: method === 'POST' ? 201 : 200, json: async () => body };
}) as unknown as typeof fetch;

/** Un trabajo como lo entrega `/reflexiones/`. */
function work(extra: Record<string, unknown> = {}) {
  return {
    id: 5,
    estudiante: 7,
    correo_estudiante: 'ana@ucen.cl',
    taller: 12,
    numero_taller: 2,
    contexto: '',
    descripcion: '',
    actores: '',
    relevancia: '',
    respuestas: { 'guiding-4': 'Lo planificado', 'guiding-5': 'Lo ocurrido' },
    estado: 'submitted',
    intentos_usados: 0,
    fecha_actualizacion: '2026-11-30T10:00:00-03:00',
    ...extra,
  };
}

const IMPULSE = {
  id: 90,
  reflexion: 5,
  propuesta_ia: 'Comentario de la IA',
  comentario_docente: '',
  estado: 'pending',
  detalle_ia: {
    pistas: [{ id: 'p1', paso: 'actores', mensaje: '¿Quién influyó?' }],
    nota_sugerida: 4.5,
    justificacion_nota: 'Justificación',
    rubrica: [],
  },
  revision_docente: {},
  numero_intento: 1,
  fecha: '2026-11-30T09:00:00-03:00',
};

beforeEach(() => {
  process.env.VITE_API_URL = 'http://api.test/api';
  localStorage.clear();
  setToken('abc');
  setCurrentUser({ uid: 'docente@ucen.cl', id: 2, email: 'docente@ucen.cl', name: 'Docente' });
  writes = [];
  failing = '';
  data = {
    '/reflexiones/': [work()],
    '/estudiantes/': [{ id: 7, correo: 'ana@ucen.cl', nombre: 'Ana Prueba' }],
    '/retroalimentaciones/': [],
    '/evaluaciones/': [],
  };
});

describe('trabajos para revisar', () => {
  it('muestra solo los enviados, con el nombre del estudiante', async () => {
    data['/reflexiones/'] = [work(), work({ id: 6, estado: 'draft' })];

    const list = await reflectionService.list();

    expect(list.map((item) => item.id)).toEqual(['5']);
    expect(list[0].studentName).toBe('Ana Prueba');
  });

  it('rotula cada respuesta con la pregunta de su taller', async () => {
    const [item] = await reflectionService.list();

    expect(item.sections.slice(0, 2)).toEqual([
      { title: '¿Qué planifiqué?', text: 'Lo planificado' },
      { title: '¿Qué ocurrió realmente?', text: 'Lo ocurrido' },
    ]);
    expect(item.sections).toHaveLength(10);
  });

  it('se puede revisar sin impulso de la IA', async () => {
    const [item] = await reflectionService.list();

    expect(item.aiFeedback).toBeNull();
    expect(item.review).toMatchObject({ status: 'pending', hints: [], assignedGrade: null });
  });

  it('con impulso muestra la propuesta de la IA y su nota sugerida', async () => {
    data['/retroalimentaciones/'] = [IMPULSE];

    const [item] = await reflectionService.list();

    expect(item.aiFeedback).toMatchObject({ suggestedGrade: 4.5 });
    expect(item.aiFeedback?.hints[0]).toMatchObject({ step: 'actors' });
    expect(item.review.generalComment).toBe('Comentario de la IA');
  });

  it('con nota oficial figura como validado', async () => {
    data['/evaluaciones/'] = [{ id: 1, estudiante: 7, taller: 12, nota: 7, fecha: '2026-11-30T12:00:00-03:00' }];

    const [item] = await reflectionService.list();

    expect(item.review).toMatchObject({ status: 'validated', assignedGrade: 7 });
  });

  it('no mezcla la nota de otro taller', async () => {
    data['/evaluaciones/'] = [{ estudiante: 7, taller: 11, nota: 7, fecha: '2026-11-30T12:00:00-03:00' }];

    const [item] = await reflectionService.list();

    expect(item.review.status).toBe('pending');
  });
});

describe('rúbrica de la IA en la revisión docente', () => {
  it('lee los niveles de cada criterio, el puntaje, la nota sugerida y el modelo', async () => {
    data['/retroalimentaciones/'] = [
      {
        ...IMPULSE,
        detalle_ia: {
          pistas: [],
          rubrica: [
            {
              numero: 1, clave: 'secuencia', etiqueta: 'Secuencia', nivel: 3,
              nivel_nombre: 'Competente', puntos_maximos: 4, justificacion: 'Ordena los hechos.',
            },
          ],
          puntaje: 17,
          puntaje_maximo: 24,
          nota_sugerida: 4.8,
          justificacion_nota: 'Buena descripción.',
          modelo: 'openai/gpt-oss-120b',
        },
      },
    ];

    const [item] = await reflectionService.list();

    expect(item.aiFeedback).toMatchObject({
      suggestedGrade: 4.8,
      gradeJustification: 'Buena descripción.',
      score: 17,
      maxScore: 24,
      model: 'openai/gpt-oss-120b',
      rubricBreakdown: [
        {
          number: 1, key: 'secuencia', label: 'Secuencia', level: 3,
          levelName: 'Competente', maxPoints: 4, justification: 'Ordena los hechos.',
        },
      ],
    });
  });

  it('una retroalimentación antigua (cumplido y puntos) se lee sin desglose y sin romper', async () => {
    data['/retroalimentaciones/'] = [
      {
        ...IMPULSE,
        detalle_ia: {
          ...IMPULSE.detalle_ia,
          rubrica: [
            { paso: 'descripcion', clave: 'detalle', etiqueta: 'Detalle', cumplido: true, puntos: 1, puntos_maximos: 1 },
          ],
        },
      },
    ];

    const [item] = await reflectionService.list();

    expect(item.aiFeedback).toMatchObject({ suggestedGrade: 4.5, gradeJustification: 'Justificación' });
    expect(item.aiFeedback?.rubricBreakdown).toBeUndefined();
    expect(item.aiFeedback?.score).toBeUndefined();
  });
});

describe('pistas sobre cualquier pregunta del taller', () => {
  const GUIDING_HINT = { id: 'g1', paso: 'guiding-7', criterio: 'causas', mensaje: '¿Por qué ocurrió?' };

  it('ubica la pista en su pregunta guiding-N y conserva el criterio', async () => {
    data['/retroalimentaciones/'] = [
      { ...IMPULSE, detalle_ia: { ...IMPULSE.detalle_ia, pistas: [GUIDING_HINT] } },
    ];

    const [item] = await reflectionService.list();

    expect(item.aiFeedback?.hints).toEqual([
      { id: 'g1', step: 'guiding-7', message: '¿Por qué ocurrió?', criterion: 'causas' },
    ]);
  });

  it('al guardar envía la pregunta guiding-N y el criterio, aunque se edite el texto', async () => {
    data['/retroalimentaciones/'] = [{ ...IMPULSE }];

    await reflectionService.saveEdit({
      reflectionId: '5',
      hints: [
        { id: 'g1', step: 'guiding-7', criterion: 'causas', message: ' Texto editado ' },
        { id: 'p1', step: 'actors', message: 'Sin criterio' },
      ],
      generalComment: 'Buen análisis.',
      assignedGrade: null,
    });

    expect(writes[0].body.revision_docente).toMatchObject({
      pistas: [
        { id: 'g1', paso: 'guiding-7', criterio: 'causas', mensaje: 'Texto editado' },
        { id: 'p1', paso: 'actores', mensaje: 'Sin criterio' },
      ],
    });
    // Una pista antigua, sin criterio, se guarda sin él.
    const [, old] = (writes[0].body.revision_docente as { pistas: Row[] }).pistas;
    expect(old).not.toHaveProperty('criterio');
  });

  it('la revisión guardada del docente se lee con sus preguntas guiding-N', async () => {
    data['/retroalimentaciones/'] = [
      { ...IMPULSE, estado: 'edited', revision_docente: { pistas: [GUIDING_HINT] } },
    ];

    const [item] = await reflectionService.list();

    expect(item.review.hints[0]).toMatchObject({ step: 'guiding-7', criterion: 'causas' });
  });
});

describe('guardar y validar la revisión', () => {
  const EDIT = {
    reflectionId: '5',
    hints: [],
    generalComment: 'Buen análisis.',
    assignedGrade: 6.5,
    gradeNotes: 'Falta fundamento.',
  };

  it('guardar no publica el comentario ni la nota', async () => {
    const saved = await reflectionService.saveEdit(EDIT);

    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({
      method: 'POST',
      path: '/retroalimentaciones/',
      body: { reflexion: 5, estado: 'edited', propuesta_ia: 'Sin propuesta de la IA' },
    });
    expect(writes[0].body).not.toHaveProperty('comentario_docente');
    expect(saved.review).toMatchObject({
      status: 'edited',
      generalComment: 'Buen análisis.',
      assignedGrade: 6.5,
    });
  });

  it('con impulso guarda sobre él sin tocar la propuesta de la IA', async () => {
    data['/retroalimentaciones/'] = [{ ...IMPULSE }];

    await reflectionService.saveEdit(EDIT);

    expect(writes[0]).toMatchObject({ method: 'PATCH', path: '/retroalimentaciones/90/' });
    expect(Object.keys(writes[0].body).sort()).toEqual(['estado', 'revision_docente']);
  });

  it('validar guarda primero la nota y después publica el comentario', async () => {
    await reflectionService.saveEdit(EDIT);
    writes = [];

    const done = await reflectionService.validate({ reflectionId: '5', assignedGrade: 6.5 });

    expect(writes.map((call) => `${call.method} ${call.path}`)).toEqual([
      'POST /evaluaciones/',
      'PATCH /retroalimentaciones/100/',
    ]);
    expect(writes[0].body).toEqual({ estudiante: 7, taller: 12, nota: 6.5 });
    expect(writes[1].body).toMatchObject({ estado: 'validated', comentario_docente: 'Buen análisis.' });
    expect(done.review.status).toBe('validated');
  });

  it('corregir una nota modifica la evaluación existente', async () => {
    data['/evaluaciones/'] = [{ id: 1, estudiante: 7, taller: 12, nota: 5, fecha: '' }];
    await reflectionService.saveEdit(EDIT);
    writes = [];

    await reflectionService.validate({ reflectionId: '5', assignedGrade: 7 });

    expect(writes[0]).toMatchObject({ method: 'PATCH', path: '/evaluaciones/1/', body: { nota: 7 } });
  });

  it('si la nota no se guarda, la revisión no queda validada', async () => {
    await reflectionService.saveEdit(EDIT);
    writes = [];
    failing = '/evaluaciones/';

    await expect(
      reflectionService.validate({ reflectionId: '5', assignedGrade: 6.5 }),
    ).rejects.toThrow();

    expect(writes).toHaveLength(1);
    expect((await reflectionService.list())[0].review.status).toBe('edited');
  });

  it('no valida sin comentario general', async () => {
    await expect(
      reflectionService.validate({ reflectionId: '5', assignedGrade: 6 }),
    ).rejects.toThrow('comentario general');
    expect(writes).toEqual([]);
  });
});
