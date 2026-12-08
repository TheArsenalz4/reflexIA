/**
 * Prueba del asistente del taller (P-4): la invariante de HU-03 vista desde la
 * pantalla. Guardar un borrador no gasta intentos de revisión; pedir un
 * impulso sí.
 *
 * `fetch` se reemplaza por un servidor falso en memoria. La revisión de datos
 * sensibles corre primero las reglas locales y, si no encuentran nada, llama
 * al servidor falso (`revisar-datos`).
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { setCurrentUser, setToken } from '../../../services/session';
import IncidentWizard from './IncidentWizard';

type Row = Record<string, unknown>;

/** Reflexión guardada en el servidor falso (null si aún no existe). */
let reflection: Row | null;
let feedbacks: Row[];
/** Notas oficiales: el Taller 2 se abre con el 1 aprobado. */
let evaluations: Row[];
/** Peticiones que modifican datos, como "POST /reflexiones/". */
let writes: string[];
/** Rechazo que devuelve `pedir-impulso/` (null si lo acepta). */
let impulseRejection: { status: number; error: string; mensaje: string } | null;
/** Respuesta de `revisar-datos/` (la revisión con IA del backend). */
let sensitiveReview: Row;
/** Cuerpos recibidos por `revisar-datos/`. */
let reviewBodies: Row[];

globalThis.fetch = jest.fn(async (url: string, init: RequestInit = {}) => {
  const method = init.method ?? 'GET';
  const path = url.replace('http://api.test/api', '');
  const body = init.body ? (JSON.parse(init.body as string) as Row) : {};
  if (method !== 'GET') writes.push(`${method} ${path}`);

  let data: unknown = [];
  if (path === '/talleres/') {
    data = [1, 2, 3, 4].map((numero) => ({
      id: 10 + numero,
      numero,
      titulo: `Taller ${numero}`,
      fecha_limite: null,
      intentos_maximos: 3,
    }));
  }
  if (path === '/retroalimentaciones/') data = feedbacks;
  if (path === '/evaluaciones/') data = evaluations;
  if (path === '/reflexiones/') data = reflection ? [reflection] : [];

  if (method === 'POST' && path === '/reflexiones/') {
    reflection = newReflection(body);
    data = reflection;
  }
  if (method === 'PATCH') {
    reflection = { ...reflection, ...body };
    data = reflection;
  }
  if (path.endsWith('/revisar-datos/')) {
    reviewBodies.push(body);
    data = sensitiveReview;
  }
  if (path.endsWith('/pedir-impulso/')) {
    if (impulseRejection) {
      const { status, error, mensaje } = impulseRejection;
      return { ok: false, status, json: async () => ({ error, mensaje, campos: {} }) };
    }
    // El servidor evalúa con la IA, guarda el impulso y descuenta el intento.
    const used = Number(reflection!.intentos_usados) + 1;
    reflection = { ...reflection, intentos_usados: used };
    const feedback = {
      id: 90 + used,
      reflexion: 5,
      propuesta_ia: 'Profundiza la relación entre los hechos y el aprendizaje.',
      detalle_ia: {
        pistas: [{ id: 'g1', paso: 'guiding-4', criterio: 'emociones', mensaje: '¿Qué emociones notaste en ti?' }],
      },
      relato: {},
      numero_intento: used,
      fecha: '2026-11-30T12:00:00-03:00',
    };
    feedbacks = [...feedbacks, feedback];
    data = { retroalimentacion: feedback, intentos_usados: used, intentos_maximos: 3 };
  }
  return { ok: true, status: method === 'POST' ? 201 : 200, json: async () => data };
}) as unknown as typeof fetch;

function newReflection(extra: Row = {}): Row {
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

const LONG = 'Texto suficientemente largo para poder pedir un impulso a la inteligencia artificial.';

const attemptsLeft = (left: number) => `Te quedan ${left} de 3 intentos de revisión`;

beforeEach(() => {
  process.env.VITE_API_URL = 'http://api.test/api';
  localStorage.clear();
  setToken('abc');
  setCurrentUser({ uid: 'ana@ucen.cl', id: 7, email: 'ana@ucen.cl', name: 'Ana' });
  reflection = null;
  feedbacks = [];
  evaluations = [];
  writes = [];
  impulseRejection = null;
  sensitiveReview = { revision: 'completa', hallazgos: [], mensaje: null };
  reviewBodies = [];
});

/** Abre el Taller 1 con todo respondido, pasa la revisión de datos sensibles y confirma. */
async function openReadyWorkshop() {
  reflection = newReflection({
    descripcion: LONG,
    actores: LONG,
    relevancia: LONG,
    respuestas: { 'guiding-4': LONG, 'guiding-5': LONG, 'guiding-6': LONG },
  });
  const user = userEvent.setup();
  render(<IncidentWizard workshopId="workshop-1" />);

  await user.click(await screen.findByRole('button', { name: /^Paso 6:/ }));
  await user.click(screen.getByRole('button', { name: 'Detectar datos sensibles' }));
  await screen.findByText('No se detectaron datos sensibles.');
  await user.click(screen.getByRole('checkbox', { name: /Confirmo que revisé y anonimicé mis respuestas/ }));
  return user;
}

describe('asistente del taller: intentos de revisión', () => {
  it('guardar un borrador no cambia el contador', async () => {
    const user = userEvent.setup();
    render(<IncidentWizard workshopId="workshop-1" />);

    await user.type(await screen.findByRole('textbox', { name: '¿Qué ocurrió?' }), 'Una clase distinta');
    expect(screen.getByText(attemptsLeft(3))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Guardar borrador' }));

    expect(await screen.findByText(/Borrador guardado a las/)).toBeInTheDocument();
    expect(screen.getByText(attemptsLeft(3))).toBeInTheDocument();
    expect(screen.getByText(/Intentos de revisión: 0 de 3/)).toBeInTheDocument();
    expect(writes).toEqual(['POST /reflexiones/']);
  });

  it('pedir un impulso sí baja el contador', async () => {
    reflection = newReflection({
      descripcion: LONG,
      actores: LONG,
      relevancia: LONG,
      respuestas: { 'guiding-4': LONG, 'guiding-5': LONG, 'guiding-6': LONG },
    });
    const user = userEvent.setup();
    render(<IncidentWizard workshopId="workshop-1" />);

    await user.click(await screen.findByRole('button', { name: /^Paso 6:/ }));
    expect(screen.getByText(attemptsLeft(3))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Detectar datos sensibles' }));
    await screen.findByText('No se detectaron datos sensibles.');
    const confirmation = screen.getByRole('checkbox', {
      name: /Confirmo que revisé y anonimicé mis respuestas/,
    });
    expect(screen.getByRole('button', { name: 'Pedir impulso' })).toBeDisabled();
    await user.click(confirmation);
    expect(screen.getByRole('button', { name: 'Pedir impulso' })).toBeEnabled();
    await user.type(screen.getByRole('textbox'), 'Texto agregado después de confirmar.');
    expect(screen.getByRole('button', { name: 'Pedir impulso' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Detectar datos sensibles' }));
    await screen.findByText('No se detectaron datos sensibles.');
    await user.click(screen.getByRole('checkbox', {
      name: /Confirmo que revisé y anonimicé mis respuestas/,
    }));
    await user.click(screen.getByRole('button', { name: 'Pedir impulso' }));

    expect(await screen.findByText(attemptsLeft(2))).toBeInTheDocument();
    expect(writes.filter((write) => write.includes('impulso'))).toEqual([
      'POST /reflexiones/5/pedir-impulso/',
    ]);
    // La pista sobre una pregunta propia del taller aparece bajo esa pregunta.
    expect(screen.getByRole('heading', { name: '¿Qué emociones generó? ¿Qué sentí?' })).toBeInTheDocument();
    expect(screen.getByText('¿Qué emociones notaste en ti?')).toBeInTheDocument();
  });

  it('si el servidor rechaza el impulso, muestra su mensaje y el contador no cambia', async () => {
    const mensaje = 'La IA está recibiendo muchas solicitudes. Vuelve a intentarlo en un minuto.';
    impulseRejection = { status: 503, error: 'ia_no_disponible', mensaje };
    const user = await openReadyWorkshop();

    await user.click(screen.getByRole('button', { name: 'Pedir impulso' }));

    expect(await screen.findByText(mensaje)).toBeInTheDocument();
    expect(screen.getByText(attemptsLeft(3))).toBeInTheDocument();
  });

  it('el Taller 2, sin campos del relato, también tiene El Impulso', async () => {
    evaluations = [{ numero_taller: 1, nota: 5, resultado: 'approved', fecha: '2026-12-01T10:00:00-03:00' }];
    reflection = newReflection({
      numero_taller: 2,
      respuestas: Object.fromEntries(
        Array.from({ length: 10 }, (_, index) => [`guiding-${index + 4}`, LONG]),
      ),
    });
    const user = userEvent.setup();
    render(<IncidentWizard workshopId="workshop-2" />);

    await user.click(await screen.findByRole('button', { name: /^Paso 10:/ }));
    await user.click(screen.getByRole('button', { name: 'Detectar datos sensibles' }));
    await screen.findByText('No se detectaron datos sensibles.');
    await user.click(screen.getByRole('checkbox', { name: /Confirmo que revisé y anonimicé mis respuestas/ }));
    await user.click(screen.getByRole('button', { name: 'Pedir impulso' }));

    expect(await screen.findByText(attemptsLeft(2))).toBeInTheDocument();
    expect(writes).toContain('POST /reflexiones/5/pedir-impulso/');
    // La pista sobre guiding-4 aparece bajo la primera fila de la matriz.
    expect(screen.getByRole('heading', { name: '¿Qué planifiqué?' })).toBeInTheDocument();
    expect(screen.getByText('¿Qué emociones notaste en ti?')).toBeInTheDocument();
  });
});

describe('asistente del taller: detección de datos sensibles', () => {
  /** Abre el Taller 1 con todo respondido y aprieta "Detectar datos sensibles". */
  async function detectInWorkshop1(description = LONG) {
    reflection = newReflection({
      descripcion: description,
      actores: LONG,
      relevancia: LONG,
      respuestas: { 'guiding-4': LONG, 'guiding-5': LONG, 'guiding-6': LONG },
    });
    const user = userEvent.setup();
    render(<IncidentWizard workshopId="workshop-1" />);
    await user.click(await screen.findByRole('button', { name: /^Paso 6:/ }));
    await user.click(screen.getByRole('button', { name: 'Detectar datos sensibles' }));
    return user;
  }

  it('si las reglas locales encuentran algo, no llama al backend', async () => {
    await detectInWorkshop1(`${LONG} El estudiante Martín se negó a trabajar.`);

    expect(await screen.findByText('Se detectó 1 posible dato sensible')).toBeInTheDocument();
    expect(reviewBodies).toEqual([]);
  });

  it('si no, envía las respuestas en pantalla al backend con las claves de la API, sin guardarlas', async () => {
    await detectInWorkshop1();
    await screen.findByText('No se detectaron datos sensibles.');

    expect(reviewBodies).toEqual([
      {
        textos: {
          descripcion: LONG,
          actores: LONG,
          relevancia: LONG,
          'guiding-4': LONG,
          'guiding-5': LONG,
          'guiding-6': LONG,
        },
      },
    ]);
    expect(writes).toEqual(['POST /talleres/11/revisar-datos/']);
  });

  it('marca el nombre suelto que encontró la IA en su pregunta y no deja pedir el impulso', async () => {
    const description = `Después mikzulat se negó a trabajar. ${LONG}`;
    sensitiveReview = {
      revision: 'completa',
      hallazgos: [
        { paso: 'descripcion', pregunta: '¿Qué ocurrió?', tipo: 'estudiante', fragmento: 'mikzulat', inicio: 8, fin: 16, origen: 'ia' },
      ],
      mensaje: null,
    };
    await detectInWorkshop1(description);

    expect(await screen.findByText('Se detectó 1 posible dato sensible')).toBeInTheDocument();
    // Solo se muestra la pregunta con el dato, no las demás respuestas.
    const alert = screen.getByRole('alert', { name: 'Datos sensibles detectados en tus respuestas' });
    expect(within(alert).getByRole('heading', { name: '¿Qué ocurrió?' })).toBeInTheDocument();
    expect(within(alert).getByText('mikzulat')).toBeInTheDocument();
    expect(within(alert).queryByRole('heading', { name: '¿Quiénes participaron?' })).not.toBeInTheDocument();
    // Una sola pregunta de las seis del taller.
    expect(within(alert).getAllByRole('heading', { level: 4 })).toHaveLength(1);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pedir impulso' })).toBeDisabled();
  });

  it('con solo_reglas muestra el aviso del servidor y deja confirmar y pedir el impulso', async () => {
    const mensaje = 'No se pudo hacer la revisión con IA en este momento: solo se revisaron los patrones habituales.';
    sensitiveReview = { revision: 'solo_reglas', hallazgos: [], mensaje };
    const user = await detectInWorkshop1();

    expect(await screen.findByText(mensaje)).toBeInTheDocument();
    expect(screen.getByText('No se detectaron identificadores habituales en esta revisión local.')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /Confirmo que revisé y anonimicé mis respuestas/ }));
    expect(screen.getByRole('button', { name: 'Pedir impulso' })).toBeEnabled();
  });
});
