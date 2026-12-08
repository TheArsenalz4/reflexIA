/**
 * @module services/criticalIncidentService
 *
 * Capa de servicio para la Historia de Usuario 3:
 * Análisis Estructurado de Incidentes Críticos (RF-03).
 *
 * Responsabilidades:
 * - Listar los 4 talleres con su estado en el flujo lineal.
 * - Leer, guardar y descartar el borrador de un taller.
 * - Entregar el marco teórico de cada taller (panel lateral).
 * - Pedir un impulso de la IA y registrar el intento (HU-02, `requestImpulse`).
 * - Revisar los datos sensibles con la IA del backend (HU-05, `reviewSensitiveData`).
 * - Entregar la nota y la retroalimentación que validó el docente.
 *
 * Estado actual (F-6, en curso): los **textos de los borradores** se guardan
 * en la API de Django (`/reflexiones/`), igual que las respuestas a las preguntas
 * de cada taller (`answers`, campo `respuestas`). El paso actual sigue en
 * localStorage, porque el backend no lo tiene. El impulso se pide con una
 * sola llamada, `POST /reflexiones/<id>/pedir-impulso/`: el servidor evalúa
 * con la IA lo guardado, guarda el impulso y descuenta el intento.
 *
 * Regla R4 (AI_GUIDELINES §9): las vistas y componentes NO llaman
 * a la API directamente; lo hacen a través de este servicio.
 *
 * Este servicio NO conoce HU-04. El bloqueo por aprobación del marco
 * teórico se resuelve en un único punto: el hook `useTheoryGate`.
 */

import type {
  Workshop,
  WorkshopStatus,
  WorkshopOutcome,
  WorkshopAttempt,
  IncidentDraft,
  IncidentStep,
  HintStep,
  AIFeedbackHint,
  WorkshopTheory,
  SaveDraftPayload,
  SubmitWorkshopPayload,
  SubmitWorkshopResponse,
  FetchWorkshopsResponse,
  WorkshopResult,
} from '../models/criticalIncident';

import { DEFAULT_WORKSHOP_CONFIG, UNLOCK_GRADE } from '../models/criticalIncident';
import { WORKSHOP_THEORY } from '../views/critical-incidents/data/workshopTheory';
import { getWorkshopQuestions } from '../views/critical-incidents/data/workshopForms';
import { readUserStorage, writeUserStorage } from '../utils/userStorage';
import { formatGrade } from '../utils/formatGrade';
import { apiStepFrom, stepFromApi } from '../utils/apiSteps';
import type {
  SensitiveCategory,
  SensitiveFinding,
  SensitiveReviewResult,
  SensitiveReviewStatus,
  SensitiveSection,
} from '../models/sensitiveData';
import { ApiError, apiRequest } from './apiClient';
import { getCurrentUser } from './session';

// ─────────────────────────────────────────────
// Claves de localStorage (mock temporal)
// ─────────────────────────────────────────────

const STORAGE_KEYS = {
  DRAFTS: 'reflexia_incident_drafts',
} as const;

/**
 * Datos de un borrador que quedan en el navegador. `answers` solo se conserva
 * aquí mientras el servidor no confirme que las guardó en `respuestas`.
 */
type DraftExtras = Pick<IncidentDraft, 'currentStep' | 'answers' | 'isAutoSaved' | 'savedAt'>;

/**
 * Datos locales de los borradores, indexados por `workshopId`.
 */
type DraftStore = Record<string, DraftExtras>;

/** Los cuatro textos de una reflexión, con los nombres del backend. */
interface ApiTexts {
  contexto: string;
  descripcion: string;
  actores: string;
  relevancia: string;
}

/**
 * Pista como la entrega la API. `paso` es un campo del relato (`descripcion`)
 * o una pregunta propia del taller (`guiding-N`); `criterio`, la clave del
 * criterio de la rúbrica (no viene en las pistas antiguas).
 */
interface ApiHint {
  id: string;
  paso: string;
  criterio?: string;
  mensaje: string;
}

/** Reflexión tal como la entrega `/reflexiones/`. */
interface ApiReflection extends ApiTexts {
  /** Preguntas propias del taller; ausente si el servidor aún no las guarda. */
  respuestas?: Record<string, string>;
  id: number;
  numero_taller: number;
  intentos_usados: number;
  fecha_actualizacion: string;
}

/** Taller tal como lo entrega `/talleres/` (solo lo que se usa aquí). */
interface ApiWorkshop {
  id: number;
  numero: number;
  titulo: string;
  fecha_limite: string | null;
  intentos_maximos: number;
}

/** Impulso guardado, como lo entrega `/retroalimentaciones/` al estudiante. */
interface ApiFeedback {
  id: number;
  reflexion: number;
  propuesta_ia: string;
  detalle_ia: { pistas?: ApiHint[] };
  /** El servidor solo lo entrega cuando la revisión está validada. */
  revision_docente?: {
    pistas?: ApiHint[];
    notas_calificacion?: string;
  };
  comentario_docente?: string;
  estado?: 'pending' | 'edited' | 'validated';
  relato: Partial<ApiTexts>;
  /** null en una retroalimentación que no nació de un impulso. */
  numero_intento: number | null;
  fecha: string;
}

const EMPTY_TEXTS: ApiTexts = { contexto: '', descripcion: '', actores: '', relevancia: '' };

/** Intentos de revisión usados y permitidos, indexados por `workshopId`. */
type UsageStore = Record<string, { used: number; max: number }>;

/** Nota de cada taller calificado, indexada por `workshopId`. */
type ResultStore = Record<string, { grade: number; outcome: WorkshopOutcome; resolvedAt: string }>;

/** Nota oficial como la entrega `/evaluaciones/` (solo las propias). */
interface ApiEvaluation {
  numero_taller: number;
  nota: number;
  resultado: WorkshopOutcome;
  fecha: string;
}

// ─────────────────────────────────────────────
// Definición de los talleres (mock)
// ─────────────────────────────────────────────
// TODO: Reemplazar por endpoint GET /api/critical-incidents/workshops.
// Esta es la única fuente de la lista de talleres: la usan el asistente de
// incidentes críticos y la lista de talleres (RepositoryView).
// Título (`topic`), objetivo (`description`) y producto (`subtitle`) salen de
// los documentos "Taller 1" a "Taller 4" de la profesora.
// [POR DEFINIR] Los plazos son provisionales: los configurará el profesor
// guía (RF-06). El formulario de cada taller todavía es el mismo de 4 pasos.

const WORKSHOP_DEFINITIONS: Pick<
  Workshop,
  'id' | 'number' | 'title' | 'topic' | 'subtitle' | 'description' | 'deadline'
>[] = [
  {
    id: 'workshop-1',
    number: 1,
    title: 'Taller 1',
    topic: 'Identificación del incidente crítico',
    subtitle: 'Producto: Ficha del incidente',
    description:
      'Evocar una experiencia de aula significativa y sacarla a la luz sin ' +
      'juzgarla aún.',
    deadline: null,
  },
  {
    id: 'workshop-2',
    number: 2,
    title: 'Taller 2',
    topic: 'Análisis del incidente crítico: de la descripción a la comprensión de la práctica',
    subtitle: 'Producto: Matriz de análisis de contradicciones',
    description:
      'Analizar un incidente crítico ocurrido durante la práctica profesional, ' +
      'identificando las causas, decisiones pedagógicas, factores contextuales ' +
      'y creencias docentes involucradas, con el propósito de comprender su ' +
      'impacto en los procesos de enseñanza y aprendizaje.',
    deadline: null,
  },
  {
    id: 'workshop-3',
    number: 3,
    title: 'Taller 3',
    topic: 'Confrontación teórica y con pares y/o docentes',
    subtitle: 'Producto: Mapa conceptual que vincula tu experiencia con 1 o 2 conceptos teóricos',
    description:
      'Iluminar el problema con teoría pedagógica para evitar que la reflexión ' +
      'sea solo "sentido común".',
    deadline: null,
  },
  {
    id: 'workshop-4',
    number: 4,
    title: 'Taller 4',
    topic: 'De la reflexión a la transformación de la práctica docente',
    subtitle:
      'Producto: Diseño de Intervención Pedagógica Transformada (DIPT) y Matriz de Transformación Profesional',
    description:
      'Diseñar una intervención pedagógica transformada a partir del análisis ' +
      'de un incidente crítico, integrando los aprendizajes obtenidos durante ' +
      'el proceso reflexivo, los referentes teóricos estudiados y evidencias ' +
      'de la práctica, con el propósito de mejorar la toma de decisiones ' +
      'pedagógicas y fortalecer el desarrollo profesional docente.',
    deadline: null,
  },
];

// ─────────────────────────────────────────────
// Utilidades internas
// ─────────────────────────────────────────────

/** Lanza un error si el taller no existe. */
function assertWorkshopExists(workshopId: string): void {
  if (!WORKSHOP_DEFINITIONS.some((w) => w.id === workshopId)) {
    throw new Error(`El taller "${workshopId}" no existe.`);
  }
}

/** El número del taller que corresponde a un `workshopId` ("workshop-2" → 2). */
function workshopNumber(workshopId: string): number {
  assertWorkshopExists(workshopId);
  return WORKSHOP_DEFINITIONS.find((w) => w.id === workshopId)!.number;
}

/** Reflexiones del estudiante con sesión abierta (la API solo le entrega las suyas). */
function fetchReflections(): Promise<ApiReflection[]> {
  return apiRequest<ApiReflection[]>('/reflexiones/');
}

/** La reflexión del taller, o undefined si todavía no existe. */
async function findReflection(workshopId: string): Promise<ApiReflection | undefined> {
  const number = workshopNumber(workshopId);
  return (await fetchReflections()).find((r) => r.numero_taller === number);
}

/** true si algún texto de la reflexión tiene contenido. */
function hasText(texts: ApiTexts): boolean {
  return [texts.contexto, texts.descripcion, texts.actores, texts.relevancia]
    .some((text) => text.trim() !== '');
}

/** true si alguna respuesta de las preguntas del taller tiene contenido. */
function hasAnswers(answers: Record<string, string> | undefined): boolean {
  return Object.values(answers ?? {}).some((answer) => answer.trim() !== '');
}

/** Crea la reflexión del taller. La API pide el id del taller, no su número. */
async function createReflection(
  workshopId: string,
  texts: ApiTexts,
  respuestas?: Record<string, string>,
): Promise<ApiReflection> {
  const user = getCurrentUser();
  if (!user) {
    throw new Error('Tu sesión no está activa. Inicia sesión nuevamente e inténtalo otra vez.');
  }

  const number = workshopNumber(workshopId);
  const talleres = await apiRequest<ApiWorkshop[]>('/talleres/');
  const taller = talleres.find((t) => t.numero === number);
  if (!taller) {
    throw new Error(`El taller ${number} no está cargado en el servidor. Avisa a tu profesor guía.`);
  }

  return apiRequest<ApiReflection>('/reflexiones/', {
    method: 'POST',
    body: { estudiante: user.id, taller: taller.id, ...texts, ...(respuestas && { respuestas }) },
  });
}

/**
 * Guarda los textos y las respuestas del taller: modifica la reflexión si ya
 * existe o la crea. Nunca envía intentos ni estado, así que no los cambia.
 */
async function saveReflection(
  workshopId: string,
  texts: ApiTexts,
  respuestas?: Record<string, string>,
): Promise<ApiReflection> {
  const existing = await findReflection(workshopId);
  return existing
    ? apiRequest<ApiReflection>(`/reflexiones/${existing.id}/`, {
        method: 'PATCH',
        body: { ...texts, ...(respuestas && { respuestas }) },
      })
    : createReflection(workshopId, texts, respuestas);
}

/**
 * Pistas de la API en el formato del asistente. Una pista sobre una pregunta
 * desconocida se descarta: el servidor solo acepta preguntas del taller.
 */
function toHints(hints: ApiHint[] | undefined): AIFeedbackHint[] {
  return (hints ?? []).flatMap((hint) => {
    const step = stepFromApi(hint.paso);
    if (!step) return [];
    return [{
      id: hint.id,
      step,
      message: hint.mensaje,
      ...(hint.criterio && { criterion: hint.criterio }),
    }];
  });
}

/**
 * Convierte un impulso guardado en un intento del asistente.
 *
 * El backend no entrega al estudiante la nota sugerida ni su justificación:
 * quedan vacías. Ninguna pantalla del estudiante las muestra.
 */
function toAttempt(workshopId: string, stored: ApiFeedback): WorkshopAttempt {
  const attemptNumber = stored.numero_intento!;
  return {
    attemptNumber,
    workshopId,
    content: {
      context: stored.relato.contexto ?? '',
      description: stored.relato.descripcion ?? '',
      actors: stored.relato.actores ?? '',
      relevance: stored.relato.relevancia ?? '',
    },
    feedback: {
      id: String(stored.id),
      workshopId,
      attemptNumber,
      hints: toHints(stored.detalle_ia.pistas),
      generalComment: stored.propuesta_ia,
      suggestedGrade: 0,
      gradeJustification: '',
      createdAt: stored.fecha,
    },
    status: 'reviewed',
    submittedAt: stored.fecha,
  };
}

/**
 * Construye la lista de talleres con su estado en el flujo lineal.
 *
 * Prioridad del estado: `completed` > `locked` > `in-progress` > `available`.
 * Un taller con nota, aprobado o reprobado, cuenta como completado. El
 * siguiente solo se desbloquea con `UNLOCK_GRADE` (4,0). El bloqueo por
 * aprobación de HU-04 NO se calcula aquí (ver `useTheoryGate`).
 */
function buildWorkshops(
  // Solo importa qué talleres tienen borrador (las claves).
  drafts: Record<string, unknown>,
  usage: UsageStore,
  results: ResultStore,
  apiWorkshops: ApiWorkshop[],
): Workshop[] {
  const { maxAttemptsPerWorkshop } = DEFAULT_WORKSHOP_CONFIG;
  const workshops: Workshop[] = [];

  WORKSHOP_DEFINITIONS.forEach((definition, index) => {
    const apiWorkshop = apiWorkshops.find((workshop) => workshop.numero === definition.number);
    if (!apiWorkshop) {
      throw new Error(`El taller ${definition.number} no está cargado en el servidor.`);
    }
    const used = usage[definition.id];
    const result = results[definition.id];
    const previousUnlocks =
      index === 0 || (workshops[index - 1].bestScore ?? 0) >= UNLOCK_GRADE;

    let status: WorkshopStatus;
    if (result) status = 'completed';
    else if (!previousUnlocks) status = 'locked';
    else if (drafts[definition.id]) status = 'in-progress';
    else status = 'available';

    workshops.push({
      ...definition,
      // El número ("Taller 3") es fijo; el tema sale del `titulo` de la API,
      // que desde los textos de la profesora es el tema completo. Si llega
      // vacío, queda el del documento.
      topic: apiWorkshop.titulo?.trim() || definition.topic,
      deadline: apiWorkshop.fecha_limite,
      status,
      bestScore: result ? result.grade : null,
      attemptsUsed: used?.used ?? 0,
      maxAttempts: used?.max ?? maxAttemptsPerWorkshop,
      outcome: result ? result.outcome : null,
      completedAt: result ? result.resolvedAt : null,
    });
  });

  return workshops;
}

// ─────────────────────────────────────────────
// Impulsos de la IA (HU-02)
// ─────────────────────────────────────────────

/**
 * Exige el mínimo de caracteres en **todas** las preguntas del taller, del
 * relato y propias (`guiding-N`), como el servidor. Así un pedido que el
 * servidor rechazaría no gasta uno de los pedidos por hora.
 */
function assertImpulseContent(
  workshopId: string,
  content: Record<IncidentStep, string>,
  answers: Record<string, string> = {},
): void {
  const { minCharactersPerField } = DEFAULT_WORKSHOP_CONFIG;
  const textOf = (key: string) =>
    (key in content ? content[key as IncidentStep] : answers[key]) ?? '';

  const short = getWorkshopQuestions(workshopId).filter(
    ({ key }) => textOf(key).trim().length < minCharactersPerField,
  );
  if (short.length > 0) {
    throw new Error(
      `Para pedir un impulso, cada respuesta necesita al menos ${minCharactersPerField} ` +
        `caracteres. Desarrolla más: ${short.map(({ title }) => `"${title}"`).join(', ')}.`,
    );
  }
}

/**
 * Lee el estado actual y comprueba que el taller admite pedir un impulso:
 * no está bloqueado y aún le quedan intentos de revisión. El servidor vuelve
 * a revisar el límite al guardar.
 */
async function loadRequestableWorkshop(workshopId: string): Promise<Workshop> {
  const { workshops } = await criticalIncidentService.fetchWorkshops();
  const workshop = workshops.find((w) => w.id === workshopId);
  if (!workshop) {
    throw new Error(`El taller "${workshopId}" no existe.`);
  }
  if (workshop.status === 'locked') {
    throw new Error(
      `Este taller aún está bloqueado. Necesitas un ${formatGrade(UNLOCK_GRADE)} en el taller anterior.`,
    );
  }
  if (workshop.attemptsUsed >= workshop.maxAttempts) {
    throw new Error(
      `Ya usaste los ${workshop.maxAttempts} intentos de revisión de este taller. ` +
        'No puedes pedir más impulsos.',
    );
  }
  return workshop;
}

// ─────────────────────────────────────────────
// Revisión de datos sensibles con la IA (HU-05)
// ─────────────────────────────────────────────

/** Lo que responde `POST /talleres/<id>/revisar-datos/`. */
interface ApiSensitiveReview {
  revision: 'reglas' | 'completa' | 'solo_reglas';
  hallazgos: {
    paso: string;
    pregunta: string;
    tipo: 'estudiante' | 'docente' | 'establecimiento' | 'otro';
    fragmento: string;
    inicio: number;
    fin: number;
    origen: 'reglas' | 'ia';
  }[];
  mensaje: string | null;
}

/** Lo que la revisión con IA acepta en total (el impulso, lo mismo). */
const MAX_REVIEW_CHARACTERS = 15_000;

const REVIEW_STATUS: Record<ApiSensitiveReview['revision'], SensitiveReviewStatus> = {
  reglas: 'rules',
  completa: 'complete',
  solo_reglas: 'rules-only',
};

const CATEGORY_FROM_API: Record<ApiSensitiveReview['hallazgos'][number]['tipo'], SensitiveCategory> = {
  estudiante: 'student_name',
  docente: 'teacher_name',
  establecimiento: 'school_name',
  otro: 'other_pii',
};

/** Lo que se pide al estudiante cuando la IA no revisó. */
const CHECK_YOURSELF =
  'Solo se revisaron los patrones habituales: revisa tú mismo que no queden nombres de ' +
  'personas ni de establecimientos.';

/** Resultado sin la IA: no bloquea, solo avisa por qué. */
function rulesOnly(message: string): SensitiveReviewResult {
  return { status: 'rules-only', findings: [], message };
}

/**
 * Aviso cuando la llamada falla. Con 400 y 429 se usa el mensaje del
 * servidor (el del campo, si lo trae); sin conexión o con un 500, uno general.
 */
function reviewFailureMessage(error: unknown): string {
  if (error instanceof ApiError && (error.status === 400 || error.status === 429)) {
    const reason = Object.values(error.fields).flat()[0] ?? error.message;
    return `No se pudo hacer la revisión con IA: ${reason} ${CHECK_YOURSELF}`;
  }
  return `No se pudo hacer la revisión con IA en este momento. ${CHECK_YOURSELF}`;
}

// ─────────────────────────────────────────────
// Servicio público
// ─────────────────────────────────────────────

/**
 * Servicio del registro estructurado de incidentes críticos.
 *
 * Firma estable: cuando el backend esté listo, se reemplazan
 * los cuerpos de cada método sin cambiar la interfaz pública.
 */
export const criticalIncidentService = {

  /**
   * Obtiene los datos base de los talleres sin leer el progreso de un
   * estudiante. El panel docente los usa para mostrar valores por defecto.
   */
  async fetchWorkshopPacingDefaults(): Promise<
    Pick<Workshop, 'id' | 'number' | 'title' | 'topic' | 'deadline' | 'maxAttempts'>[]
  > {
    return WORKSHOP_DEFINITIONS.map((definition) => ({
      ...definition,
      maxAttempts: DEFAULT_WORKSHOP_CONFIG.maxAttemptsPerWorkshop,
    }));
  },

  /**
   * Obtiene los 4 talleres con su estado y la configuración vigente.
   *
   * Los borradores y los intentos usados salen de GET /reflexiones/, y el
   * máximo de intentos de GET /talleres/. Los resultados todavía son locales.
   */
  async fetchWorkshops(): Promise<FetchWorkshopsResponse> {
    const [reflections, talleres, evaluations] = await Promise.all([
      fetchReflections(),
      apiRequest<ApiWorkshop[]>('/talleres/'),
      apiRequest<ApiEvaluation[]>('/evaluaciones/'),
    ]);
    const usage: UsageStore = Object.fromEntries(
      talleres.map((taller) => [
        `workshop-${taller.numero}`,
        {
          used: reflections.find((r) => r.numero_taller === taller.numero)?.intentos_usados ?? 0,
          max: taller.intentos_maximos,
        },
      ]),
    );
    const drafts = Object.fromEntries(
      reflections
        .filter((r) => hasText(r) || hasAnswers(r.respuestas))
        .map((r) => [`workshop-${r.numero_taller}`, true]),
    );
    const results: ResultStore = Object.fromEntries(
      evaluations.map((evaluation) => [
        `workshop-${evaluation.numero_taller}`,
        {
          grade: Number(evaluation.nota),
          outcome: evaluation.resultado,
          resolvedAt: evaluation.fecha,
        },
      ]),
    );

    return {
      workshops: buildWorkshops(drafts, usage, results, talleres),
      config: DEFAULT_WORKSHOP_CONFIG,
    };
  },

  /**
   * Obtiene el borrador guardado de un taller.
   * Retorna `null` si el estudiante aún no tiene borrador.
   *
   * Los textos y las respuestas vienen de GET /reflexiones/; el paso actual,
   * del navegador.
   */
  async getDraft(workshopId: string): Promise<IncidentDraft | null> {
    const reflection = await findReflection(workshopId);
    const extras = (readUserStorage<DraftStore>(STORAGE_KEYS.DRAFTS) ?? {})[workshopId];
    if (!reflection) return null;
    // Lo escrito antes de que el servidor guardara respuestas sigue en el navegador.
    const answers = hasAnswers(reflection.respuestas) ? reflection.respuestas : extras?.answers;
    if (!hasText(reflection) && !hasAnswers(answers)) return null;

    return {
      workshopId,
      context: reflection.contexto,
      description: reflection.descripcion,
      actors: reflection.actores,
      relevance: reflection.relevancia,
      answers,
      currentStep: extras?.currentStep ?? 'context',
      savedAt: reflection.fecha_actualizacion,
      isAutoSaved: extras?.isAutoSaved ?? false,
    };
  },

  /**
   * Guarda (crea o reemplaza) el borrador de un taller.
   *
   * Regla de negocio (RF-03): guardar un borrador NO descuenta intentos
   * de revisión. Por eso solo envía los cuatro textos y las respuestas con POST
   * o PATCH a /reflexiones/ y nunca toca los intentos ni el estado.
   *
   * `isAutoSaved` distingue el guardado automático del manual; no forma
   * parte de `SaveDraftPayload` porque no es contenido del estudiante.
   */
  async saveDraft(
    payload: SaveDraftPayload,
    isAutoSaved = false,
  ): Promise<IncidentDraft> {
    const texts: ApiTexts = {
      contexto: payload.context,
      descripcion: payload.description,
      actores: payload.actors,
      relevancia: payload.relevance,
    };

    const respuestas = payload.answers;
    const saved = await saveReflection(payload.workshopId, texts, respuestas);

    // Si el servidor no devuelve el campo, no las guardó: quedan en el navegador.
    const storedOnServer = saved.respuestas !== undefined;
    const extras: DraftExtras = {
      currentStep: payload.currentStep,
      answers: storedOnServer ? undefined : respuestas,
      isAutoSaved,
      savedAt: saved.fecha_actualizacion,
    };
    const drafts = readUserStorage<DraftStore>(STORAGE_KEYS.DRAFTS) ?? {};
    drafts[payload.workshopId] = extras;
    writeUserStorage(STORAGE_KEYS.DRAFTS, drafts);

    return {
      workshopId: payload.workshopId,
      context: saved.contexto,
      description: saved.descripcion,
      actors: saved.actores,
      relevance: saved.relevancia,
      ...extras,
      answers: respuestas,
    };
  },

  /**
   * Envía el trabajo al docente: guarda lo escrito y deja la reflexión como
   * enviada (`submitted`). No descuenta intentos. Si el servidor no puede
   * recibir las respuestas del taller, no la envía incompleta.
   */
  async submitWork(payload: SaveDraftPayload): Promise<IncidentDraft> {
    const draft = await criticalIncidentService.saveDraft(payload);
    const reflection = await findReflection(payload.workshopId);

    if (!reflection || (hasAnswers(payload.answers) && reflection.respuestas === undefined)) {
      throw new Error(
        'El servidor todavía no puede recibir todas las respuestas de este taller. ' +
          'Tu borrador quedó guardado en este navegador; avisa a tu profesor guía.',
      );
    }

    await apiRequest(`/reflexiones/${reflection.id}/`, {
      method: 'PATCH',
      body: { estado: 'submitted' },
    });
    return draft;
  },

  /**
   * Descarta el borrador de un taller.
   * No falla si el taller no tenía borrador.
   *
   * El backend no deja al estudiante eliminar reflexiones (borraría sus
   * impulsos y devolvería los intentos): se vacían los textos y las respuestas.
   */
  async clearDraft(workshopId: string): Promise<void> {
    const existing = await findReflection(workshopId);
    if (existing) {
      await apiRequest(`/reflexiones/${existing.id}/`, {
        method: 'PATCH',
        body: { ...EMPTY_TEXTS, respuestas: {} },
      });
    }

    const drafts = readUserStorage<DraftStore>(STORAGE_KEYS.DRAFTS) ?? {};
    delete drafts[workshopId];
    writeUserStorage(STORAGE_KEYS.DRAFTS, drafts);
  },

  /**
   * Obtiene el marco teórico y las lecturas sugeridas de un taller (panel
   * lateral `TheoryReferenceSidebar`). Salen de los documentos de la profesora.
   */
  async getTheory(workshopId: string): Promise<WorkshopTheory> {
    assertWorkshopExists(workshopId);
    return WORKSHOP_THEORY[workshopId];
  },

  /**
   * Pide un impulso de la IA sobre las respuestas del taller y registra el
   * intento (HU-02 / RF-02).
   *
   * Primero guarda lo escrito (textos del relato y `respuestas`), porque la IA
   * evalúa lo guardado. Después hace una sola llamada,
   * `POST /reflexiones/<id>/pedir-impulso/`: el servidor revisa los datos
   * sensibles, evalúa con la rúbrica del taller, guarda el impulso y
   * descuenta 1 intento (RF-06).
   *
   * Antes de llamar se revisa aquí lo que se puede saber sin el servidor
   * (taller bloqueado, sin intentos, alguna respuesta del taller con menos de
   * 50 caracteres): el servidor cuenta
   * también los pedidos rechazados en su límite por hora. Ningún rechazo
   * descuenta intentos; los del servidor traen su `mensaje` listo para mostrar.
   */
  async requestImpulse(
    payload: Omit<SubmitWorkshopPayload, 'attemptNumber'>,
  ): Promise<SubmitWorkshopResponse> {
    const { workshopId } = payload;
    assertWorkshopExists(workshopId);

    const content = {
      context: payload.context,
      description: payload.description,
      actors: payload.actors,
      relevance: payload.relevance,
    };
    assertImpulseContent(workshopId, content, payload.answers);

    // Falla rápido si no se puede pedir, antes de esperar a la IA.
    const workshop = await loadRequestableWorkshop(workshopId);
    const reflection = await saveReflection(
      workshopId,
      {
        contexto: content.context,
        descripcion: content.description,
        actores: content.actors,
        relevancia: content.relevance,
      },
      payload.answers,
    );

    // El estudiante solo llega aquí después de confirmar que anonimizó (HU-05).
    const response = await apiRequest<{
      retroalimentacion: ApiFeedback;
      intentos_usados: number;
      intentos_maximos: number;
    }>(`/reflexiones/${reflection.id}/pedir-impulso/`, {
      method: 'POST',
      body: { confirmo_anonimizacion: true },
    });

    const attempt = toAttempt(workshopId, response.retroalimentacion);
    return {
      attempt,
      feedback: attempt.feedback!,
      workshop: {
        ...workshop,
        attemptsUsed: response.intentos_usados,
        maxAttempts: response.intentos_maximos,
      },
    };
  },

  /**
   * Revisa los datos sensibles de las respuestas en pantalla con el backend
   * (`POST /talleres/<id>/revisar-datos/`), sin guardarlas. Quien llama ya
   * pasó las reglas locales sin encontrar nada.
   *
   * Solo se envían las preguntas del taller (las demás claves el servidor
   * las rechaza). El servidor repite sus reglas y, si no encuentran nada,
   * pregunta a la IA, que atrapa nombres sueltos y apodos. Recuerda lo ya
   * revisado, así que repetir sin cambios no vuelve a llamar a la IA.
   *
   * Nunca bloquea al estudiante: si la IA no revisa (no está disponible, el
   * texto pasa de 15.000 caracteres o la llamada falla), devuelve
   * `rules-only` con el aviso y el estudiante sigue con su confirmación.
   */
  async reviewSensitiveData(
    workshopId: string,
    sections: Pick<SensitiveSection, 'key' | 'text'>[],
  ): Promise<SensitiveReviewResult> {
    const number = workshopNumber(workshopId);
    const asked = new Set(getWorkshopQuestions(workshopId).map((question) => question.key));
    const toReview = sections.filter((section) => asked.has(section.key));
    if (toReview.length === 0) return { status: 'rules-only', findings: [], message: null };

    // Un texto más largo el servidor lo rechaza: no se gasta una revisión.
    const total = toReview.reduce((sum, section) => sum + section.text.length, 0);
    if (total > MAX_REVIEW_CHARACTERS) {
      return rulesOnly(
        `Tus respuestas suman ${total.toLocaleString('es-CL')} caracteres y la revisión con IA ` +
          `y el impulso aceptan hasta ${MAX_REVIEW_CHARACTERS.toLocaleString('es-CL')}. ${CHECK_YOURSELF}`,
      );
    }

    try {
      const taller = (await apiRequest<ApiWorkshop[]>('/talleres/')).find((t) => t.numero === number);
      if (!taller) throw new Error(`El taller ${number} no está cargado en el servidor.`);

      const textos = Object.fromEntries(
        toReview.map((section) => [apiStepFrom(section.key as HintStep), section.text]),
      );
      const review = await apiRequest<ApiSensitiveReview>(`/talleres/${taller.id}/revisar-datos/`, {
        method: 'POST',
        body: { textos },
      });

      const findings = review.hallazgos.flatMap((finding): SensitiveFinding[] => {
        const key = stepFromApi(finding.paso);
        if (!key) return [];
        return [{
          key,
          word: finding.fragmento,
          startIndex: finding.inicio,
          endIndex: finding.fin,
          category: CATEGORY_FROM_API[finding.tipo] ?? 'other_pii',
          source: finding.origen === 'ia' ? 'ai' : 'rules',
        }];
      });
      return { status: REVIEW_STATUS[review.revision], findings, message: review.mensaje };
    } catch (error) {
      return rulesOnly(reviewFailureMessage(error));
    }
  },

  /**
   * Obtiene los intentos de revisión de un taller, del más antiguo al más
   * reciente. Cada uno trae el impulso que se entregó.
   *
   * Salen de GET /retroalimentaciones/ (la API solo entrega las propias).
   */
  async getAttempts(workshopId: string): Promise<WorkshopAttempt[]> {
    const reflection = await findReflection(workshopId);
    if (!reflection) return [];

    const stored = await apiRequest<ApiFeedback[]>('/retroalimentaciones/');
    return stored
      .filter((item) => item.reflexion === reflection.id && item.numero_intento !== null)
      .sort((a, b) => a.numero_intento! - b.numero_intento!)
      .map((item) => toAttempt(workshopId, item));
  },

  /**
   * Nota y retroalimentación validadas de un taller, o null si no tiene nota.
   * El comentario del docente solo se escribe al validar; si está corrigiendo,
   * se sigue mostrando el último que validó.
   */
  async getResult(workshopId: string): Promise<WorkshopResult | null> {
    const number = workshopNumber(workshopId);
    const evaluation = (await apiRequest<ApiEvaluation[]>('/evaluaciones/')).find(
      (item) => item.numero_taller === number,
    );
    if (!evaluation) return null;

    const reflection = await findReflection(workshopId);
    const stored = reflection ? await apiRequest<ApiFeedback[]>('/retroalimentaciones/') : [];
    const reviewed = stored.filter(
      (item) =>
        item.reflexion === reflection?.id &&
        (item.estado === 'validated' || Boolean(item.comentario_docente)),
    );
    const review = reviewed.filter((item) => item.estado === 'validated').pop() ?? reviewed.pop();

    return {
      grade: Number(evaluation.nota),
      outcome: evaluation.resultado,
      comment: review?.comentario_docente ?? '',
      hints: toHints(review?.revision_docente?.pistas),
      gradeNotes: review?.revision_docente?.notas_calificacion ?? '',
    };
  },
};
