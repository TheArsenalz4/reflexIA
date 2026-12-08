/**
 * @module services/reflectionService
 *
 * Revisión de los trabajos de taller por el profesor guía (HU-02 / RF-02).
 *
 * Usa la API de Django:
 * - `/reflexiones/`: los trabajos enviados por los estudiantes.
 * - `/estudiantes/`: nombre y correo de cada uno.
 * - `/retroalimentaciones/`: los impulsos de la IA y la revisión docente.
 * - `/evaluaciones/`: la nota oficial. Un trabajo con nota figura "validado".
 *
 * La IA es solo un apoyo: un trabajo sin impulsos (hoy, los talleres 2 a 4)
 * se revisa igual, con `aiFeedback` en null.
 *
 * Qué ve el estudiante y cuándo:
 * - **Guardar** deja las orientaciones editadas y las observaciones de la nota
 *   en `revision_docente`, que el servidor le oculta hasta validar. Al validar,
 *   el estudiante también las recibe.
 * - El comentario y la nota en borrador quedan solo en el navegador del
 *   docente: `comentario_docente` sí es visible para el estudiante.
 * - **Validar** envía la nota oficial y, después, el comentario.
 *
 * La propuesta original de la IA (`propuesta_ia`, `detalle_ia`) nunca se
 * modifica.
 *
 * Regla R4 (AI_GUIDELINES §9): las vistas y componentes NO llaman a la API
 * directamente; lo hacen a través de este servicio (vía los hooks de la vista).
 */

import {
  INCIDENT_STEPS,
  type AIFeedback,
  type AIFeedbackHint,
  type IncidentStep,
} from '../models/criticalIncident';
import type {
  Reflection,
  ReflectionContent,
  ReflectionReview,
  ReflectionSection,
  SaveReviewEditPayload,
  ValidateReviewPayload,
} from '../models/reflection';
import { getWorkshopQuestions } from '../views/critical-incidents/data/workshopForms';
import { readUserStorage, writeUserStorage } from '../utils/userStorage';
import { apiStepFrom, stepFromApi } from '../utils/apiSteps';
import { apiRequest } from './apiClient';

// ─────────────────────────────────────────────
// Formatos de la API
// ─────────────────────────────────────────────

interface ApiReflection {
  id: number;
  estudiante: number;
  correo_estudiante: string;
  taller: number;
  numero_taller: number;
  contexto: string;
  descripcion: string;
  actores: string;
  relevancia: string;
  respuestas?: Record<string, string>;
  estado: 'draft' | 'submitted' | 'reviewed';
  intentos_usados: number;
  fecha_actualizacion: string;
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

/**
 * Criterio de la rúbrica en `detalle_ia.rubrica`. Las retroalimentaciones
 * antiguas, de prueba, traen otro formato (`cumplido`, `puntos`, `paso`) y
 * no tienen `nivel`.
 */
interface ApiRubricCriterion {
  numero?: number;
  clave: string;
  etiqueta: string;
  nivel?: number;
  nivel_nombre?: string;
  puntos_maximos: number;
  justificacion?: string;
}

interface ApiFeedback {
  id: number;
  reflexion: number;
  propuesta_ia: string;
  comentario_docente: string;
  estado: 'pending' | 'edited' | 'validated';
  /**
   * Lo que propuso la IA. El profesor recibe además la rúbrica, el puntaje y
   * la nota sugerida (el estudiante no).
   */
  detalle_ia: {
    pistas?: ApiHint[];
    nota_sugerida?: number;
    justificacion_nota?: string;
    rubrica?: ApiRubricCriterion[];
    puntaje?: number;
    puntaje_maximo?: number;
    modelo?: string;
  };
  revision_docente: { pistas?: ApiHint[]; notas_calificacion?: string };
  /** null en una retroalimentación que no nació de un impulso. */
  numero_intento: number | null;
  fecha: string | null;
}

interface ApiEvaluation {
  id: number;
  estudiante: number;
  taller: number;
  nota: number;
  fecha: string;
}

interface ApiStudent {
  id: number;
  correo: string;
  nombre: string;
}

/** Comentario y nota que el docente aún no valida (solo en su navegador). */
interface LocalDraft {
  generalComment: string;
  assignedGrade: number | null;
}

type DraftStore = Record<string, LocalDraft>;

const DRAFTS_KEY = 'reflexia_review_drafts';

/** Texto de `propuesta_ia` (obligatorio) cuando el trabajo no tiene impulsos. */
const NO_AI_PROPOSAL = 'Sin propuesta de la IA';

/** Una reflexión de la pantalla junto con los registros de la API de donde salió. */
interface Entry {
  reflection: Reflection;
  item: ApiReflection;
  /** Retroalimentación donde se guarda la revisión (undefined si no hay ninguna). */
  feedback: ApiFeedback | undefined;
  evaluation: ApiEvaluation | undefined;
}

// ─────────────────────────────────────────────
// Conversión
// ─────────────────────────────────────────────

/**
 * Pistas de la API en el formato de la pantalla. Una pista sobre una pregunta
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

/** Lo que respondió el estudiante, en el orden del formulario de su taller. */
function toSections(workshopId: string, content: ReflectionContent, answers: Record<string, string>) {
  const questions = getWorkshopQuestions(workshopId);
  const textOf = (key: string) =>
    (key in content ? content[key as IncidentStep] : answers[key]) ?? '';

  const sections: ReflectionSection[] = questions.map(({ key, title }) => ({
    title,
    text: textOf(key),
  }));

  // Respuestas escritas que el formulario actual no pregunta: no se ocultan.
  const asked = new Set(questions.map((question) => question.key));
  INCIDENT_STEPS.filter((step) => !asked.has(step.id) && content[step.id].trim()).forEach((step) =>
    sections.push({ title: step.title, text: content[step.id] }),
  );
  Object.entries(answers)
    .filter(([key, text]) => !asked.has(key) && text.trim())
    .forEach(([, text]) => sections.push({ title: 'Pregunta adicional', text }));

  return sections;
}

/**
 * Rúbrica por niveles, puntaje y modelo. Si algún criterio no trae `nivel`
 * (formato antiguo), no hay desglose: solo se muestran la nota y su
 * justificación.
 */
function toRubric(detail: ApiFeedback['detalle_ia']): Partial<AIFeedback> {
  const rubric = detail.rubrica ?? [];
  const hasLevels =
    rubric.length > 0 && rubric.every((criterion) => typeof criterion.nivel === 'number');
  if (!hasLevels) return {};

  return {
    rubricBreakdown: rubric.map((criterion, index) => ({
      number: criterion.numero ?? index + 1,
      key: criterion.clave,
      label: criterion.etiqueta,
      level: criterion.nivel!,
      levelName: criterion.nivel_nombre ?? '',
      maxPoints: criterion.puntos_maximos,
      justification: criterion.justificacion ?? '',
    })),
    ...(typeof detail.puntaje === 'number' && { score: detail.puntaje }),
    ...(typeof detail.puntaje_maximo === 'number' && { maxScore: detail.puntaje_maximo }),
    ...(detail.modelo && { model: detail.modelo }),
  };
}

/** El último impulso de la reflexión, o null si nunca pidió uno. */
function toAIFeedback(workshopId: string, impulse: ApiFeedback | undefined): AIFeedback | null {
  const detail = impulse?.detalle_ia;
  if (!impulse || !detail || detail.nota_sugerida === undefined) return null;
  return {
    id: String(impulse.id),
    workshopId,
    attemptNumber: impulse.numero_intento!,
    hints: toHints(detail.pistas),
    generalComment: impulse.propuesta_ia,
    suggestedGrade: detail.nota_sugerida,
    gradeJustification: detail.justificacion_nota ?? '',
    ...toRubric(detail),
    createdAt: impulse.fecha ?? '',
  };
}

/**
 * Estado y contenido de la revisión. Con nota oficial figura "validada", salvo
 * que el docente haya guardado cambios después (vuelve a "editada").
 */
function toReview(
  feedback: ApiFeedback | undefined,
  aiFeedback: AIFeedback | null,
  evaluation: ApiEvaluation | undefined,
  draft: LocalDraft | undefined,
): ReflectionReview {
  const editing = feedback?.estado === 'edited';
  const validated = evaluation !== undefined && !editing;
  const status = validated
    ? 'validated'
    : editing || feedback?.estado === 'validated'
      ? 'edited'
      : 'pending';
  // Un borrador local solo cuenta mientras la revisión no esté validada.
  const pending = validated ? undefined : draft;
  const teacherHints = feedback?.revision_docente.pistas;
  const official = evaluation ? Number(evaluation.nota) : null;

  return {
    status,
    hints: teacherHints ? toHints(teacherHints) : (aiFeedback?.hints ?? []).map((hint) => ({ ...hint })),
    generalComment:
      pending?.generalComment ?? (feedback?.comentario_docente || aiFeedback?.generalComment || ''),
    assignedGrade: pending ? pending.assignedGrade : official,
    gradeNotes: feedback?.revision_docente.notas_calificacion ?? '',
    reviewedAt: evaluation?.fecha ?? null,
  };
}

/** Reúne los cuatro recursos y arma las reflexiones enviadas, de la más reciente a la más antigua. */
async function loadEntries(): Promise<Entry[]> {
  const [reflections, students, feedbacks, evaluations] = await Promise.all([
    apiRequest<ApiReflection[]>('/reflexiones/'),
    apiRequest<ApiStudent[]>('/estudiantes/'),
    apiRequest<ApiFeedback[]>('/retroalimentaciones/'),
    apiRequest<ApiEvaluation[]>('/evaluaciones/'),
  ]);
  const names = new Map(students.map((student) => [student.id, student.nombre]));
  const drafts = readUserStorage<DraftStore>(DRAFTS_KEY) ?? {};

  return reflections
    // Los borradores son del estudiante: el docente solo revisa lo enviado.
    .filter((item) => item.estado !== 'draft')
    .map((item): Entry => {
      const workshopId = `workshop-${item.numero_taller}`;
      const content: ReflectionContent = {
        context: item.contexto,
        description: item.descripcion,
        actors: item.actores,
        relevance: item.relevancia,
      };
      const own = feedbacks
        .filter((feedback) => feedback.reflexion === item.id)
        .sort((a, b) => (a.numero_intento ?? 0) - (b.numero_intento ?? 0) || a.id - b.id);
      const impulse = own.filter((feedback) => feedback.numero_intento !== null).pop();
      const aiFeedback = toAIFeedback(workshopId, impulse);
      const evaluation = evaluations.find(
        (grade) => grade.estudiante === item.estudiante && grade.taller === item.taller,
      );
      // Donde el docente ya trabajó; si no, el último impulso.
      const feedback =
        own.filter((entry) => entry.estado !== 'pending').pop() ?? impulse ?? own[own.length - 1];

      const reflection: Reflection = {
        id: String(item.id),
        studentName: names.get(item.estudiante) || null,
        studentEmail: item.correo_estudiante,
        workshopId,
        workshopNumber: item.numero_taller,
        attemptNumber: item.intentos_usados,
        content,
        sections: toSections(workshopId, content, item.respuestas ?? {}),
        submittedAt: item.fecha_actualizacion,
        aiFeedback,
        review: toReview(feedback, aiFeedback, evaluation, drafts[String(item.id)]),
      };
      return { reflection, item, feedback, evaluation };
    })
    .sort((a, b) => b.reflection.submittedAt.localeCompare(a.reflection.submittedAt));
}

async function findEntry(reflectionId: string): Promise<Entry> {
  const found = (await loadEntries()).find((entry) => entry.reflection.id === reflectionId);
  if (!found) throw new Error('Ese trabajo ya no está disponible para revisión.');
  return found;
}

function saveDraft(reflectionId: string, draft: LocalDraft | null): void {
  const drafts = readUserStorage<DraftStore>(DRAFTS_KEY) ?? {};
  if (draft) drafts[reflectionId] = draft;
  else delete drafts[reflectionId];
  writeUserStorage(DRAFTS_KEY, drafts);
}

/**
 * La revisión en el formato que pide el backend. Cada pista conserva su
 * criterio de la rúbrica, aunque el docente haya editado el texto.
 */
function toTeacherReview(hints: ReflectionReview['hints'], gradeNotes: string) {
  return {
    pistas: hints.map((hint) => ({
      id: hint.id,
      paso: apiStepFrom(hint.step),
      ...(hint.criterion && { criterio: hint.criterion }),
      mensaje: hint.message.trim(),
    })),
    notas_calificacion: gradeNotes.trim(),
  };
}

/** Guarda en la retroalimentación existente o crea una si el trabajo no tiene. */
async function writeFeedback(entry: Entry, body: Record<string, unknown>): Promise<void> {
  if (entry.feedback) {
    await apiRequest(`/retroalimentaciones/${entry.feedback.id}/`, { method: 'PATCH', body });
    return;
  }
  await apiRequest('/retroalimentaciones/', {
    method: 'POST',
    body: { reflexion: entry.item.id, propuesta_ia: NO_AI_PROPOSAL, ...body },
  });
}

function isValidGrade(grade: number | null): grade is number {
  return grade !== null && !Number.isNaN(grade) && grade >= 1 && grade <= 7;
}

// ─────────────────────────────────────────────
// Servicio público
// ─────────────────────────────────────────────

export const reflectionService = {
  /** Lista los trabajos enviados, del más reciente al más antiguo. */
  async list(): Promise<Reflection[]> {
    return (await loadEntries()).map((entry) => entry.reflection);
  },

  /** Obtiene un trabajo enviado con su detalle. */
  async get(reflectionId: string): Promise<Reflection> {
    return (await findEntry(reflectionId)).reflection;
  },

  /**
   * Guarda la revisión sin validarla: el estudiante todavía no ve nada de
   * ella. La nota oficial anterior, si había, sigue vigente.
   */
  async saveEdit(payload: SaveReviewEditPayload): Promise<Reflection> {
    if (payload.hints.some((hint) => hint.message.trim() === '')) {
      throw new Error('Hay un impulso sin texto. Escribe la orientación o elimínalo antes de guardar.');
    }
    const generalComment = payload.generalComment.trim();
    if (generalComment === '') {
      throw new Error('El comentario general está vacío. Escribe una orientación general para continuar.');
    }
    if (payload.assignedGrade !== null && !isValidGrade(payload.assignedGrade)) {
      throw new Error('La nota real debe estar dentro de la escala chilena (entre 1.0 y 7.0).');
    }

    const entry = await findEntry(payload.reflectionId);
    await writeFeedback(entry, {
      estado: 'edited',
      revision_docente: toTeacherReview(payload.hints, payload.gradeNotes ?? ''),
    });
    saveDraft(payload.reflectionId, { generalComment, assignedGrade: payload.assignedGrade });

    return (await findEntry(payload.reflectionId)).reflection;
  },

  /**
   * Valida la revisión: primero guarda la nota oficial en `/evaluaciones/` y
   * solo si eso sale bien la marca como validada y publica el comentario.
   * El resultado (aprobado o reprobado) lo calcula el servidor.
   */
  async validate(payload: ValidateReviewPayload): Promise<Reflection> {
    const entry = await findEntry(payload.reflectionId);
    const { review } = entry.reflection;
    const grade = payload.assignedGrade ?? review.assignedGrade;
    if (!isValidGrade(grade)) {
      throw new Error(
        'Debes ingresar la nota real del estudiante (entre 1.0 y 7.0) antes de validar. La calificación debe ser asignada por el docente.',
      );
    }
    if (review.generalComment.trim() === '') {
      throw new Error('Escribe un comentario general y guárdalo antes de validar.');
    }

    const nota = Math.round(grade * 10) / 10;
    if (entry.evaluation) {
      await apiRequest(`/evaluaciones/${entry.evaluation.id}/`, { method: 'PATCH', body: { nota } });
    } else {
      await apiRequest('/evaluaciones/', {
        method: 'POST',
        body: { estudiante: entry.item.estudiante, taller: entry.item.taller, nota },
      });
    }

    await writeFeedback(entry, {
      estado: 'validated',
      comentario_docente: review.generalComment.trim(),
      revision_docente: toTeacherReview(review.hints, payload.gradeNotes ?? review.gradeNotes ?? ''),
    });
    saveDraft(payload.reflectionId, null);

    return (await findEntry(payload.reflectionId)).reflection;
  },
};
