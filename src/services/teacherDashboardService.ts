/**
 * @module services/teacherDashboardService
 *
 * Capa de servicio del panel principal del profesor guía (`/docente`).
 *
 * Responsabilidad:
 * - Entregar el avance de los estudiantes en el marco teórico y los talleres.
 *
 * Los datos salen de Cloud Firestore y se cruzan por el correo del estudiante:
 * - `whitelist`: quiénes son los estudiantes con acceso activo. La
 *   administración de la whitelist ya usa la API de Django (`/usuarios/`),
 *   pero esa ruta es solo para el administrador; el panel la seguirá leyendo
 *   aquí hasta F-8, que usará `/estudiantes/` (B-8).
 * - `progress`: su avance (marco teórico, intentos, borradores). Lo publica
 *   cada estudiante desde la app (ver `studentProgressService`).
 * - `profiles`: su nombre. Por ahora se carga a mano.
 * - `evaluations`: la nota y el resultado de cada taller. Por ahora se carga
 *   a mano, hasta que la pantalla de reflexiones los guarde.
 *
 * Un estudiante sin `progress`, `profiles` o `evaluations` igual aparece:
 * con sus actividades como "no entregado" y, sin perfil, sin nombre.
 *
 * Regla R4 (AI_GUIDELINES §9): las vistas y componentes NO llaman
 * a la API directamente; lo hacen a través de este servicio (vía hook).
 *
 * Los permisos los aplican las reglas de seguridad de Firestore.
 */

import { collection, getDocs, query, where } from 'firebase/firestore';

import { DEFAULT_QUIZ_CONFIG } from '../models/theoryQuiz';
import type { WorkshopEvaluation } from '../models/studentEvaluation';
import { PROGRESS_COLLECTION } from '../models/studentProgress';
import { THEORY_ACTIVITY_ID } from '../models/workPacing';
import {
  GRADE_THRESHOLDS,
  type PerformanceStatus,
  type StudentActivityProgress,
  type StudentProgress,
  type TeacherDashboardData,
} from '../models/teacherDashboard';
import { getPerformanceStatus } from '../utils/performanceStatus';
import { criticalIncidentService } from './criticalIncidentService';
import { firestoreDb } from './firebase';
import { studentEvaluationService, type WorkshopEvaluations } from './studentEvaluationService';
import { studentProfileService } from './studentProfileService';

// ─────────────────────────────────────────────
// Lectura de Firestore
// ─────────────────────────────────────────────

/** Contenido de un documento de Firestore, todavía sin revisar su forma. */
type RawDocument = Record<string, unknown>;

/** Indica si un valor es un objeto (y no null ni un arreglo). */
function isRecord(value: unknown): value is RawDocument {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Lee toda una colección y la devuelve como un Map (id del documento → datos). */
async function readCollection(name: string): Promise<Map<string, RawDocument>> {
  if (!firestoreDb) {
    throw new Error('Firebase no está configurado. Revisa las variables VITE_FIREBASE_*.');
  }
  const snapshot = await getDocs(collection(firestoreDb, name));
  return new Map(snapshot.docs.map((item) => [item.id, item.data()]));
}

/**
 * Correos de los estudiantes con acceso activo, según la colección
 * `whitelist` de Firestore.
 *
 * La consulta filtra por `role == 'student'` porque las reglas de Firestore
 * solo dejan al profesor guía listar estudiantes; sin ese filtro la consulta
 * sería rechazada. Los revocados y los documentos mal escritos se descartan.
 */
async function readActiveStudentEmails(): Promise<string[]> {
  if (!firestoreDb) {
    throw new Error('Firebase no está configurado. Revisa las variables VITE_FIREBASE_*.');
  }
  const studentsQuery = query(collection(firestoreDb, 'whitelist'), where('role', '==', 'student'));
  const snapshot = await getDocs(studentsQuery);
  return snapshot.docs
    .map((item) => item.data())
    .filter((data) => data.status === 'active' && typeof data.email === 'string')
    .map((data) => data.email as string);
}

// ─────────────────────────────────────────────
// Interpretación de los documentos
// ─────────────────────────────────────────────
// Estas funciones leen el documento `progress` tomando solo lo que está bien
// escrito e ignorando el resto, en vez de romper todo el panel. Los nombres
// (`profiles`) y las notas (`evaluations`) los leen sus propios servicios,
// con el mismo criterio.

/** Avance del marco teórico que publicó el estudiante. */
interface TheoryProgress {
  isApproved: boolean;
  attemptsUsed: number;
  /** Mejor nota del cuestionario (null si no ha intentado o el resumen es anterior al Lab 9). */
  bestGrade: number | null;
  /** Si usó todos los intentos sin aprobar. */
  isBlocked: boolean;
}

/** Devuelve el valor si es un número, y si no, el valor de respaldo. */
function readNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Marco teórico del documento `progress` (sin avance si no existe). */
function readTheoryProgress(progress: RawDocument | undefined): TheoryProgress {
  const theory = progress?.theory;
  if (!isRecord(theory)) {
    return { isApproved: false, attemptsUsed: 0, bestGrade: null, isBlocked: false };
  }

  const bestGrade = readNumber(theory.bestGrade, Number.NaN);
  return {
    isApproved: theory.isApproved === true,
    attemptsUsed: readNumber(theory.attemptsUsed, 0),
    bestGrade: Number.isNaN(bestGrade) ? null : bestGrade,
    isBlocked: theory.isBlocked === true,
  };
}

/** Intentos de revisión usados en un taller, según el documento `progress`. */
function readWorkshopAttempts(progress: RawDocument | undefined, workshopId: string): number {
  const workshops = progress?.workshops;
  if (!isRecord(workshops)) return 0;

  const workshop = workshops[workshopId];
  return isRecord(workshop) ? readNumber(workshop.attemptsUsed, 0) : 0;
}

// ─────────────────────────────────────────────
// Construcción de los datos
// ─────────────────────────────────────────────

/**
 * Estado de desempeño de un taller.
 *
 * El resultado que marca el profesor manda: reprobado es reprobado y
 * aprobado es aprobado (o sobresaliente si la nota llega a 5.0). Si solo hay
 * nota, se usa la tabla de notas. Sin evaluación, el taller no se entregó.
 */
function getWorkshopStatus(evaluation: WorkshopEvaluation | undefined): PerformanceStatus {
  if (!evaluation) return 'not-submitted';
  if (evaluation.outcome === 'failed') return 'failed';
  if (evaluation.outcome === 'approved') {
    const isExcellent = evaluation.grade !== null && evaluation.grade >= GRADE_THRESHOLDS.excellent;
    return isExcellent ? 'excellent' : 'approved';
  }
  return getPerformanceStatus(evaluation.grade);
}

/**
 * Estado del marco teórico: aprobado, reprobado o sin entregar. Se aprueba
 * por aciertos (8 de 10), no por nota, así que no usa los colores por nota.
 */
function getTheoryStatus(theory: TheoryProgress): PerformanceStatus {
  if (theory.isApproved) return 'approved';
  // Bloqueado: usó los 9 intentos sin aprobar (CU-08).
  if (theory.isBlocked) return 'failed';
  // Respaldo para resúmenes anteriores al Lab 9, que no traen isBlocked.
  if (theory.attemptsUsed >= DEFAULT_QUIZ_CONFIG.maxAttempts) return 'failed';
  return 'not-submitted';
}

/** Plazo e intentos máximos de un taller, tal como los ven hoy los estudiantes. */
interface WorkshopLimits {
  id: string;
  title: string;
  deadline: string | null;
  maxAttempts: number;
}

/** Arma las 5 actividades de un estudiante (marco teórico y talleres 1 a 4). */
function buildActivities(
  workshops: WorkshopLimits[],
  progress: RawDocument | undefined,
  evaluations: WorkshopEvaluations | undefined,
): StudentActivityProgress[] {
  const theory = readTheoryProgress(progress);

  const theoryActivity: StudentActivityProgress = {
    activityId: THEORY_ACTIVITY_ID,
    title: 'Marco teórico',
    status: getTheoryStatus(theory),
    // Mejor nota del cuestionario, con el tope de cada bloque (T4 del Lab 9).
    grade: theory.bestGrade,
    attemptsUsed: theory.attemptsUsed,
    maxAttempts: DEFAULT_QUIZ_CONFIG.maxAttempts,
    // El marco teórico no tiene plazo por defecto.
    deadline: null,
  };

  const workshopActivities = workshops.map((workshop): StudentActivityProgress => {
    const workshopEvaluation = evaluations?.get(workshop.id);
    return {
      activityId: workshop.id,
      title: workshop.title,
      status: getWorkshopStatus(workshopEvaluation),
      grade: workshopEvaluation?.grade ?? null,
      attemptsUsed: readWorkshopAttempts(progress, workshop.id),
      maxAttempts: workshop.maxAttempts,
      deadline: workshop.deadline,
    };
  });

  return [theoryActivity, ...workshopActivities];
}

/** Nombre con el que se ordena la lista: el nombre, o el correo si no tiene. */
function sortKey(student: StudentProgress): string {
  return student.name ?? student.email;
}

/** Une los datos de cada estudiante de la whitelist con su avance, nombre y notas. */
function buildStudents(
  emails: string[],
  workshops: WorkshopLimits[],
  progressByEmail: Map<string, RawDocument>,
  nameByEmail: Map<string, string>,
  evaluationsByEmail: Map<string, WorkshopEvaluations>,
): StudentProgress[] {
  return emails
    .map((email): StudentProgress => ({
      id: email,
      name: nameByEmail.get(email) ?? null,
      email,
      activities: buildActivities(
        workshops,
        progressByEmail.get(email),
        evaluationsByEmail.get(email),
      ),
    }))
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b), 'es'));
}

// ─────────────────────────────────────────────
// Servicio público
// ─────────────────────────────────────────────

/** Servicio del panel docente. Los hooks llaman a este objeto; las vistas no (regla R4). */
export const teacherDashboardService = {

  /**
   * Devuelve el avance de todos los estudiantes con acceso activo.
   *
   * Los plazos y los intentos máximos de los talleres son los que hoy ven los
   * estudiantes. Todavía no se lee la configuración que guarda el profesor en
   * `/docente/plazos` (queda pendiente junto con HU-06).
   */
  async fetchDashboard(): Promise<TeacherDashboardData> {
    const [studentEmails, progressByEmail, nameByEmail, evaluationsByEmail, workshopDefaults] =
      await Promise.all([
        readActiveStudentEmails(),
        readCollection(PROGRESS_COLLECTION),
        studentProfileService.fetchNames(),
        studentEvaluationService.fetchAll(),
        criticalIncidentService.fetchWorkshopPacingDefaults(),
      ]);

    const workshops: WorkshopLimits[] = workshopDefaults
      .slice()
      .sort((a, b) => a.number - b.number)
      .map(({ id, title, deadline, maxAttempts }) => ({ id, title, deadline, maxAttempts }));

    return {
      students: buildStudents(
        studentEmails,
        workshops,
        progressByEmail,
        nameByEmail,
        evaluationsByEmail,
      ),
      generatedAt: new Date().toISOString(),
    };
  },
};
