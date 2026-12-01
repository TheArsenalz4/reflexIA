/**
 * P-3: la evaluación del marco teórico (HU-04) contra la API, con `fetch`
 * simulado.
 *
 * Se monta la vista real (hook, servicio y componentes) y se recorre como lo
 * haría un estudiante: comenzar, responder, finalizar y ver el resultado que
 * calculó el servidor (B-Q1). El servidor falso responde según la ruta.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import { clearSession, setToken } from '../../services/session';
import TheoryQuizView from './TheoryQuizView';

interface Call {
  method: string;
  path: string;
  body: Record<string, unknown> | undefined;
}

let calls: Call[] = [];
let attempts: Record<string, unknown>[] = [];
/** Intento que devuelve `rendir`. */
let submitted: Record<string, unknown> = {};
/** true simula que no hay conexión con el servidor. */
let offline = false;

/** Pregunta como la entrega la API a un estudiante (sin `es_correcta`). */
function question(id: number) {
  return {
    id,
    enunciado: `Enunciado de la pregunta ${id}`,
    alternativas: [1, 2, 3, 4].map((n) => ({ id: id * 10 + n, texto: `Opción ${n} de la pregunta ${id}` })),
  };
}

/** Intento como lo entrega la API. */
function attempt(numero: number, extra: Record<string, unknown> = {}) {
  return {
    id: 100 + numero,
    estudiante: 7,
    numero_intento: numero,
    respuestas_correctas: 3,
    nota: 2.5,
    nota_maxima: 7.0,
    aprobado: false,
    estado: 'completed',
    fecha: '2026-12-01T10:00:00-03:00',
    ...extra,
  };
}

const fetchMock = jest.fn(async (url: string, init: RequestInit = {}) => {
  if (offline) throw new TypeError('Failed to fetch');
  const method = init.method ?? 'GET';
  const path = url.replace('http://api.test/api', '');
  const body = init.body ? JSON.parse(init.body as string) : undefined;
  calls.push({ method, path, body });

  let status = 200;
  let data: unknown = null;
  // Un banco de 10 preguntas: el intento las usa todas.
  if (path === '/preguntas/') data = Array.from({ length: 10 }, (_, i) => question(i + 1));
  if (path === '/intentos-cuestionario/') data = attempts;
  if (path === '/intentos-cuestionario/rendir/') {
    status = 201;
    data = submitted;
    attempts = [...attempts, submitted];
  }
  return { ok: true, status, json: async () => JSON.parse(JSON.stringify(data)) };
});

function renderView() {
  return render(
    // Mismas opciones que LoginView.test.tsx, para evitar los avisos de React Router v7.
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <TheoryQuizView />
    </MemoryRouter>,
  );
}

/** Texto completo de un elemento, aunque esté repartido en varias etiquetas. */
function byFullText(text: string) {
  return (_: string, element: Element | null) => element?.textContent === text;
}

beforeEach(() => {
  process.env.VITE_API_URL = 'http://api.test/api';
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  clearSession();
  setToken('token-de-prueba');
  calls = [];
  attempts = [];
  submitted = attempt(1, { respuestas_correctas: 7, nota: 4.8 });
  offline = false;
});

describe('TheoryQuizView', () => {
  it('sin intentos muestra las instrucciones y permite comenzar', async () => {
    renderView();

    expect(await screen.findByRole('button', { name: 'Comenzar evaluación' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Evaluación del Marco Teórico' })).toBeInTheDocument();
    expect(screen.getByText(/Próximo intento:/)).toHaveTextContent('1 de 9');
  });

  it('rinde la evaluación y muestra la nota que calculó el servidor', async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(await screen.findByRole('button', { name: 'Comenzar evaluación' }));
    // Responde las 10 preguntas con la primera opción que aparece.
    for (let i = 0; i < 10; i++) {
      await user.click(screen.getAllByRole('radio')[0]);
      if (i < 9) await user.click(screen.getByRole('button', { name: 'Siguiente pregunta' }));
    }
    await user.click(screen.getByRole('button', { name: 'Finalizar evaluación' }));

    // El resultado es el del servidor: 7 correctas, nota 4,8, no aprobado.
    expect(await screen.findByText('Evaluación no aprobada')).toBeInTheDocument();
    expect(screen.getByText(byFullText('Correctas: 7 · Incorrectas: 3'))).toBeInTheDocument();
    expect(screen.getByText('4,8')).toBeInTheDocument();
    // No dice cuáles fueron correctas.
    expect(screen.queryByText('Revisión de respuestas')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reintentar evaluación/ })).toBeInTheDocument();

    // Se enviaron solo las 10 respuestas: la nota no sale del navegador.
    const sent = calls.find((call) => call.method === 'POST')!;
    expect(sent.path).toBe('/intentos-cuestionario/rendir/');
    expect(sent.body!.respuestas).toHaveLength(10);
    expect(Object.keys(sent.body!).sort()).toEqual(['respuestas', 'tiempo_agotado']);
  });

  it('si ya aprobó, abre directamente en el resultado y lleva a los talleres', async () => {
    attempts = [attempt(1, { respuestas_correctas: 9, nota: 6.3, aprobado: true })];

    renderView();

    expect(await screen.findByText('¡Evaluación aprobada!')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar a los talleres' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Comenzar|Reintentar/ })).not.toBeInTheDocument();
  });

  it('con 9 intentos sin aprobar muestra el bloqueo y no deja comenzar', async () => {
    attempts = Array.from({ length: 9 }, (_, i) => attempt(i + 1));

    renderView();

    expect(await screen.findByText(/la evaluación quedó bloqueada/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Comenzar|Reintentar/ })).not.toBeInTheDocument();
  });

  it('avisa si no se pudo conectar con el servidor', async () => {
    offline = true;

    renderView();

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar el estado de la evaluación');
  });
});
