/**
 * @module services/theoryQuizService
 *
 * Capa de servicio para la Historia de Usuario 4:
 * Verificación del dominio del marco teórico (REF-21 / RF-04).
 *
 * Responsabilidades:
 * - Obtener las preguntas para un intento (selección aleatoria).
 * - Enviar las respuestas de un intento y recibir el resultado. El servidor
 *   corrige, numera el intento, calcula la nota con el tope del bloque y
 *   rechaza el envío si la evaluación ya está aprobada o bloqueada (B-Q1).
 * - Consultar el estado de aprobación del estudiante.
 * - Consultar el historial de intentos.
 *
 * Usa la API de Django (F-5):
 * - `GET /preguntas/`: el estudiante recibe las preguntas activas sin
 *   `es_correcta`, así el navegador nunca conoce las respuestas.
 * - `POST /intentos-cuestionario/rendir/`: corrige y guarda el intento.
 * - `GET /intentos-cuestionario/`: los intentos del estudiante.
 *
 * Al terminar, el estudiante ve cuántas respuestas tuvo buenas y malas, pero
 * no cuáles (decidido el 30-11-2026): el intento no trae el detalle por pregunta.
 *
 * Regla R4 (AI_GUIDELINES §9): las vistas y componentes NO llaman
 * a la API directamente; lo hacen a través de este servicio.
 */

import type {
  QuizQuestion,
  QuizAttempt,
  QuizConfig,
  TheoryApprovalStatus,
  FetchQuestionsResponse,
  SubmitAttemptPayload,
  SubmitAttemptResponse,
  QuizSubmitRejection,
} from '../models/theoryQuiz';

import { DEFAULT_QUIZ_CONFIG } from '../models/theoryQuiz';
import { ApiError, apiRequest } from './apiClient';
import { getQuizStatus } from '../utils/theoryQuizGrading';

// ─────────────────────────────────────────────
// Formato de la API
// ─────────────────────────────────────────────

/** Pregunta como la ve un estudiante: sin la alternativa correcta. */
interface ApiQuestion {
  id: number;
  enunciado: string;
  alternativas: { id: number; texto: string }[];
}

/** Intento guardado (`IntentoCuestionarioSerializer`). */
interface ApiQuizAttempt {
  id: number;
  numero_intento: number;
  respuestas_correctas: number;
  nota: number;
  nota_maxima: number;
  aprobado: boolean;
  estado: 'completed' | 'timed-out';
  fecha: string;
}

/** Envío de `rendir`: `alternativa` null es una pregunta sin responder. */
interface ApiSubmitBody {
  respuestas: { pregunta: number; alternativa: number | null }[];
  tiempo_agotado: boolean;
}

// ─────────────────────────────────────────────
// Errores del servicio
// ─────────────────────────────────────────────

/** Mensajes que ve el estudiante cuando se rechaza un envío (R10). */
const REJECTION_MESSAGES: Record<QuizSubmitRejection, string> = {
  'already-approved':
    'Ya aprobaste la evaluación diagnóstica, así que no se registró un nuevo intento.',
  blocked:
    'Usaste los 9 intentos sin aprobar y la evaluación quedó bloqueada. ' +
    'Reúnete con tu profesor guía para que te habilite un nuevo intento.',
};

/**
 * Comienzo de los mensajes con que la API rechaza un envío (400), para
 * reconocer el motivo.
 */
const API_REJECTIONS: [string, QuizSubmitRejection][] = [
  ['Ya aprobaste', 'already-approved'],
  ['Usaste los', 'blocked'],
];

/**
 * Error que lanza `submitAttempt` cuando la evaluación no admite más
 * intentos. El hook lo distingue de un fallo de red por su clase y
 * muestra `message` tal cual.
 */
export class TheoryQuizSubmitError extends Error {
  /** Motivo del rechazo. */
  readonly reason: QuizSubmitRejection;

  constructor(reason: QuizSubmitRejection) {
    super(REJECTION_MESSAGES[reason]);
    this.name = 'TheoryQuizSubmitError';
    this.reason = reason;
  }
}

/** Motivo del rechazo si el error es uno de los de `rendir`; null si es otro error. */
function rejectionOf(error: unknown): QuizSubmitRejection | null {
  if (!(error instanceof ApiError) || error.status !== 400) return null;
  const match = API_REJECTIONS.find(([start]) => error.message.startsWith(start));
  return match ? match[1] : null;
}

// ─────────────────────────────────────────────
// Utilidades internas
// ─────────────────────────────────────────────

/**
 * Selecciona `count` elementos aleatorios de un arreglo
 * usando el algoritmo Fisher-Yates (shuffle parcial).
 */
function pickRandom<T>(array: T[], count: number): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, count);
}

/**
 * Convierte una pregunta de la API. Las alternativas se revuelven: en el
 * banco real la correcta suele ser la misma letra. La respuesta correcta y
 * la explicación no llegan al navegador.
 */
function toQuestion(question: ApiQuestion): QuizQuestion {
  const options = question.alternativas.map((option) => ({
    id: String(option.id),
    label: option.texto,
  }));
  return {
    id: String(question.id),
    statement: question.enunciado,
    options: pickRandom(options, options.length),
    correctOptionId: '',
    explanation: '',
  };
}

/**
 * Convierte un intento de la API. No trae preguntas ni respuestas: el
 * estudiante solo ve cuántas tuvo buenas (`score`) y malas.
 */
function toAttempt(attempt: ApiQuizAttempt, config: QuizConfig, startedAt?: string): QuizAttempt {
  return {
    attemptNumber: attempt.numero_intento,
    questions: [],
    answers: [],
    score: attempt.respuestas_correctas,
    totalQuestions: config.questionsPerAttempt,
    grade: Number(attempt.nota),
    maxGrade: Number(attempt.nota_maxima),
    status: attempt.estado,
    startedAt: startedAt ?? attempt.fecha,
    completedAt: attempt.fecha,
  };
}

/** Intentos del estudiante, del primero al último. */
async function fetchApiAttempts(): Promise<ApiQuizAttempt[]> {
  const attempts = await apiRequest<ApiQuizAttempt[]>('/intentos-cuestionario/');
  return [...attempts].sort((a, b) => a.numero_intento - b.numero_intento);
}

/** Arma el estado de aprobación a partir de los intentos guardados en la API. */
function buildApproval(attempts: ApiQuizAttempt[], config: QuizConfig): TheoryApprovalStatus {
  const history = attempts.map((attempt) => toAttempt(attempt, config));
  const status = getQuizStatus(history, config);
  // La fecha de aprobación es la del primer intento aprobado.
  const approvedAt = attempts.find((attempt) => attempt.aprobado)?.fecha ?? null;
  const isApproved = status.isApproved || approvedAt !== null;

  if (history.length === 0) {
    return { isApproved: false, result: null, approvedAt: null };
  }

  const bestScore = status.bestScore ?? 0;

  return {
    isApproved,
    result: {
      passed: isApproved,
      bestScore,
      totalQuestions: config.questionsPerAttempt,
      bestScorePercentage: Math.round((bestScore / config.questionsPerAttempt) * 100),
      attemptsUsed: status.attemptsUsed,
      maxAttempts: config.maxAttempts,
      hasAttemptsRemaining: !isApproved && status.attemptsRemaining > 0,
      bestGrade: status.bestGrade ?? 0,
      isBlocked: !isApproved && status.isBlocked,
    },
    approvedAt,
  };
}

// ─────────────────────────────────────────────
// Servicio público
// ─────────────────────────────────────────────

/** Servicio de la evaluación del marco teórico. Los hooks llaman a este objeto; las vistas no (regla R4). */
export const theoryQuizService = {

  /**
   * Obtiene las preguntas para un nuevo intento: 10 al azar de las activas,
   * con las alternativas revueltas.
   *
   * @throws {Error} Si el banco tiene menos preguntas activas que las de un intento.
   */
  async fetchQuestions(): Promise<FetchQuestionsResponse> {
    const config = DEFAULT_QUIZ_CONFIG;
    const bank = await apiRequest<ApiQuestion[]>('/preguntas/');

    if (bank.length < config.questionsPerAttempt) {
      throw new Error('El banco no tiene preguntas suficientes para un intento.');
    }

    const questions = pickRandom(bank, config.questionsPerAttempt).map(toQuestion);
    return { questions, config };
  },

  /**
   * Envía las respuestas de un intento y recibe el resultado evaluado.
   *
   * El servidor corrige, numera el intento y calcula la nota. Si la
   * evaluación ya está aprobada o bloqueada, lanza `TheoryQuizSubmitError`
   * y no se guarda nada.
   */
  async submitAttempt(payload: SubmitAttemptPayload): Promise<SubmitAttemptResponse> {
    const config = DEFAULT_QUIZ_CONFIG;
    const body: ApiSubmitBody = {
      respuestas: payload.answers.map((answer) => ({
        pregunta: Number(answer.questionId),
        alternativa: answer.selectedOptionId ? Number(answer.selectedOptionId) : null,
      })),
      tiempo_agotado: payload.timedOut === true,
    };

    let saved: ApiQuizAttempt;
    try {
      saved = await apiRequest<ApiQuizAttempt>('/intentos-cuestionario/rendir/', {
        method: 'POST',
        body,
      });
    } catch (error) {
      const reason = rejectionOf(error);
      if (reason) throw new TheoryQuizSubmitError(reason);
      throw error;
    }

    const startedAt = new Date(
      new Date(saved.fecha).getTime() - payload.durationSeconds * 1000,
    ).toISOString();
    const attempt = toAttempt(saved, config, startedAt);
    // Estado después de guardar: con este intento puede quedar aprobado o bloqueado.
    const approval = buildApproval(await fetchApiAttempts(), config);

    return { attempt, approval };
  },

  /** Consulta el estado de aprobación del estudiante, calculado desde sus intentos. */
  async getApprovalStatus(): Promise<TheoryApprovalStatus> {
    return buildApproval(await fetchApiAttempts(), DEFAULT_QUIZ_CONFIG);
  },

  /** Consulta el historial de intentos del estudiante, con la nota de cada uno. */
  async getAttemptHistory(): Promise<QuizAttempt[]> {
    const config = DEFAULT_QUIZ_CONFIG;
    return (await fetchApiAttempts()).map((attempt) => toAttempt(attempt, config));
  },

  /** Obtiene la configuración vigente del cuestionario (DEC-15). */
  async getConfig(): Promise<QuizConfig> {
    return DEFAULT_QUIZ_CONFIG;
  },
};
