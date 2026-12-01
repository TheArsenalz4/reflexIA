/**
 * Pruebas de F-5: el cuestionario del marco teórico contra la API.
 *
 * `fetch` se reemplaza por un servidor falso en memoria. Revisan qué se
 * pide y se envía a la API, cómo se convierten las respuestas, los rechazos
 * de `rendir` y el estado de aprobación calculado desde los intentos.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { SubmitAttemptPayload } from '../models/theoryQuiz';
import { ApiError } from './apiClient';
import { theoryQuizService, TheoryQuizSubmitError } from './theoryQuizService';

interface Call {
  method: string;
  path: string;
  body: Record<string, unknown> | undefined;
}

let calls: Call[] = [];
let bank: unknown[] = [];
let attempts: Record<string, unknown>[] = [];
/** Respuesta de `rendir`: el intento guardado o un error `{ status, mensaje }`. */
let submitResult: Record<string, unknown> = {};

/** Pregunta como la entrega la API a un estudiante (sin `es_correcta`). */
function question(id: number) {
  return {
    id,
    enunciado: `Pregunta ${id}`,
    alternativas: [1, 2, 3, 4].map((n) => ({ id: id * 10 + n, texto: `Alternativa ${n}` })),
  };
}

/** Intento como lo entrega la API. */
function attempt(numero: number, extra: Record<string, unknown> = {}) {
  return {
    id: 100 + numero,
    estudiante: 7,
    correo_estudiante: 'ana@ucen.cl',
    numero_intento: numero,
    respuestas_correctas: 5,
    nota: 3.5,
    nota_maxima: 7.0,
    aprobado: false,
    estado: 'completed',
    fecha: `2026-12-01T10:0${numero}:00-03:00`,
    ...extra,
  };
}

const fetchMock = jest.fn(async (url: string, init: RequestInit = {}) => {
  const method = init.method ?? 'GET';
  const path = url.replace('http://api.test/api', '');
  const body = init.body ? JSON.parse(init.body as string) : undefined;
  calls.push({ method, path, body });

  let status = 200;
  let data: unknown = null;
  if (path === '/preguntas/') data = bank;
  if (path === '/intentos-cuestionario/') data = attempts;
  if (path === '/intentos-cuestionario/rendir/') {
    if ('mensaje' in submitResult) {
      status = submitResult.status as number;
      data = { error: 'validacion', mensaje: submitResult.mensaje, campos: {} };
    } else {
      status = 201;
      data = submitResult;
      // El intento queda guardado, como en el servidor real.
      attempts = [...attempts, submitResult];
    }
  }
  return { ok: status < 400, status, json: async () => JSON.parse(JSON.stringify(data)) };
});
globalThis.fetch = fetchMock as unknown as typeof fetch;

/** Envío con las preguntas 1 a 10, eligiendo la primera alternativa de cada una. */
function payload(extra: Partial<SubmitAttemptPayload> = {}): SubmitAttemptPayload {
  return {
    answers: Array.from({ length: 10 }, (_, index) => ({
      questionId: String(index + 1),
      selectedOptionId: String((index + 1) * 10 + 1),
    })),
    attemptNumber: 1,
    durationSeconds: 60,
    ...extra,
  };
}

beforeEach(() => {
  process.env.VITE_API_URL = 'http://api.test/api';
  calls = [];
  bank = Array.from({ length: 30 }, (_, index) => question(index + 1));
  attempts = [];
  submitResult = attempt(1);
});

describe('fetchQuestions pide las preguntas a la API', () => {
  it('elige 10 preguntas distintas de /preguntas/ y las convierte', async () => {
    const { questions, config } = await theoryQuizService.fetchQuestions();

    expect(calls).toEqual([{ method: 'GET', path: '/preguntas/', body: undefined }]);
    expect(questions).toHaveLength(config.questionsPerAttempt);
    expect(new Set(questions.map((q) => q.id)).size).toBe(10);
    const first = questions[0];
    expect(first.statement).toBe(`Pregunta ${first.id}`);
    expect(first.options).toHaveLength(4);
    // El navegador no conoce la respuesta correcta.
    expect(first.correctOptionId).toBe('');
  });

  it('revuelve las alternativas sin perder ninguna', async () => {
    const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0);

    const { questions } = await theoryQuizService.fetchQuestions();

    randomSpy.mockRestore();
    const id = Number(questions[0].id);
    const original = [1, 2, 3, 4].map((n) => String(id * 10 + n));
    const ids = questions[0].options.map((option) => option.id);
    expect(ids).not.toEqual(original);
    expect([...ids].sort()).toEqual(original);
  });

  it('falla si el banco tiene menos de 10 preguntas activas', async () => {
    bank = bank.slice(0, 9);

    await expect(theoryQuizService.fetchQuestions()).rejects.toThrow('preguntas suficientes');
  });
});

describe('submitAttempt rinde el intento en el servidor (B-Q1)', () => {
  it('envía las respuestas a rendir; una sin responder va como null', async () => {
    const answers = payload().answers;
    answers[9] = { questionId: '10', selectedOptionId: '' };

    await theoryQuizService.submitAttempt(payload({ answers, timedOut: true }));

    const sent = calls.find((call) => call.method === 'POST')!;
    expect(sent.path).toBe('/intentos-cuestionario/rendir/');
    const respuestas = sent.body!.respuestas as { pregunta: number; alternativa: number | null }[];
    expect(respuestas[0]).toEqual({ pregunta: 1, alternativa: 11 });
    expect(respuestas[9]).toEqual({ pregunta: 10, alternativa: null });
    expect(sent.body!.tiempo_agotado).toBe(true);
    // El número de intento y la nota los calcula el servidor.
    expect(Object.keys(sent.body!).sort()).toEqual(['respuestas', 'tiempo_agotado']);
  });

  it('devuelve el intento con la nota del servidor, sin el detalle por pregunta', async () => {
    submitResult = attempt(4, {
      respuestas_correctas: 9,
      nota: 5.0,
      nota_maxima: 5.0,
      aprobado: true,
      estado: 'timed-out',
    });

    const { attempt: saved } = await theoryQuizService.submitAttempt(payload());

    expect(saved).toMatchObject({
      attemptNumber: 4,
      score: 9,
      totalQuestions: 10,
      grade: 5.0,
      maxGrade: 5.0,
      status: 'timed-out',
      questions: [],
      answers: [],
    });
  });

  it('devuelve la aprobación actualizada con el intento recién guardado', async () => {
    submitResult = attempt(1, { respuestas_correctas: 8, nota: 5.5, aprobado: true });

    const { approval } = await theoryQuizService.submitAttempt(payload());

    expect(approval.isApproved).toBe(true);
    expect(approval.approvedAt).toBe(submitResult.fecha);
    expect(approval.result).toMatchObject({ attemptsUsed: 1, bestScore: 8, bestGrade: 5.5 });
  });

  it('convierte "Ya aprobaste" en un rechazo already-approved', async () => {
    submitResult = { status: 400, mensaje: 'Ya aprobaste la evaluación.' };

    const error = await theoryQuizService.submitAttempt(payload()).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TheoryQuizSubmitError);
    expect((error as TheoryQuizSubmitError).reason).toBe('already-approved');
  });

  it('convierte "Usaste los 9 intentos" en un rechazo blocked', async () => {
    submitResult = {
      status: 400,
      mensaje: 'Usaste los 9 intentos sin aprobar y la evaluación quedó bloqueada.',
    };

    const error = await theoryQuizService.submitAttempt(payload()).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(TheoryQuizSubmitError);
    expect((error as TheoryQuizSubmitError).reason).toBe('blocked');
    expect((error as Error).message).toContain('profesor guía');
  });

  it('otros errores de la API llegan tal cual', async () => {
    submitResult = { status: 400, mensaje: 'Revisa los datos enviados: hay campos con errores.' };

    const error = await theoryQuizService.submitAttempt(payload()).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).not.toBeInstanceOf(TheoryQuizSubmitError);
  });
});

describe('historial y aprobación desde /intentos-cuestionario/', () => {
  it('el historial queda ordenado por número de intento', async () => {
    attempts = [attempt(3), attempt(1), attempt(2)];

    const history = await theoryQuizService.getAttemptHistory();

    expect(history.map((a) => a.attemptNumber)).toEqual([1, 2, 3]);
  });

  it('sin intentos no está aprobado y no hay resultado', async () => {
    const approval = await theoryQuizService.getApprovalStatus();

    expect(approval).toEqual({ isApproved: false, result: null, approvedAt: null });
  });

  it('con un intento aprobado queda aprobado y sin más intentos', async () => {
    attempts = [
      attempt(1),
      attempt(2, { respuestas_correctas: 8, nota: 5.5, aprobado: true }),
    ];

    const approval = await theoryQuizService.getApprovalStatus();

    expect(approval.isApproved).toBe(true);
    expect(approval.approvedAt).toBe(attempts[1].fecha);
    expect(approval.result).toMatchObject({ attemptsUsed: 2, hasAttemptsRemaining: false, isBlocked: false });
  });

  it('9 intentos sin aprobar dejan la evaluación bloqueada', async () => {
    attempts = Array.from({ length: 9 }, (_, index) => attempt(index + 1));

    const approval = await theoryQuizService.getApprovalStatus();

    expect(approval.isApproved).toBe(false);
    expect(approval.result).toMatchObject({ attemptsUsed: 9, hasAttemptsRemaining: false, isBlocked: true });
  });
});
