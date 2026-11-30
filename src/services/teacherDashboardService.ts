/**
 * @module services/teacherDashboardService
 *
 * Capa de servicio del panel principal del profesor guía (`/docente`).
 *
 * Entrega el avance de los estudiantes en el marco teórico y los talleres,
 * cruzando por el `id` de cada estudiante estos datos de la API de Django:
 * - `/estudiantes/`: los estudiantes activos, con su nombre y correo (B-8).
 * - `/reflexiones/`: lo que enviaron y los impulsos usados en cada taller.
 * - `/evaluaciones/`: la nota y el resultado que validó el docente.
 * - `/intentos-cuestionario/`: el marco teórico. El cuestionario todavía no
 *   guarda ahí sus resultados (F-5), así que hoy llega vacío.
 * - `/talleres/`: los intentos máximos de cada taller.
 *
 * Los plazos son los mismos que hoy ven los estudiantes; leerlos del servidor
 * es parte de F-4.
 *
 * Un estudiante sin actividad igual aparece, con todo como "no entregado".
 *
 * Regla R4 (AI_GUIDELINES §9): las vistas y componentes NO llaman
 * a la API directamente; lo hacen a través de este servicio (vía hook).
 */

import { DEFAULT_QUIZ_CONFIG } from '../models/theoryQuiz';
import { THEORY_ACTIVITY_ID } from '../models/workPacing';
import {
  GRADE_THRESHOLDS,
  type PerformanceStatus,
  type StudentActivityProgress,
  type StudentProgress,
  type TeacherDashboardData,
} from '../models/teacherDashboard';
import { apiRequest } from './apiClient';
import { criticalIncidentService } from './criticalIncidentService';

// ─────────────────────────────────────────────
// Formatos de la API
// ─────────────────────────────────────────────

interface ApiStudent {
  id: number;
  correo: string;
  nombre: string;
}

interface ApiReflection {
  estudiante: number;
  numero_taller: number;
  estado: 'draft' | 'submitted' | 'reviewed';
  intentos_usados: number;
}

interface ApiEvaluation {
  estudiante: number;
  numero_taller: number;
  nota: number;
  resultado: 'approved' | 'failed';
}

interface ApiQuizAttempt {
  estudiante: number;
  nota: number;
  aprobado: boolean;
}

interface ApiWorkshop {
  numero: number;
  intentos_maximos: number;
}

// ─────────────────────────────────────────────
// Construcción de los datos
// ─────────────────────────────────────────────

/** Plazo e intentos máximos de un taller. */
interface WorkshopLimits {
  number: number;
  id: string;
  title: string;
  deadline: string | null;
  maxAttempts: number;
}

/** El resultado que validó el docente manda; sin nota, no hay desempeño. */
function getWorkshopStatus(evaluation: ApiEvaluation | undefined): PerformanceStatus {
  if (!evaluation) return 'not-submitted';
  if (evaluation.resultado === 'failed') return 'failed';
  return Number(evaluation.nota) >= GRADE_THRESHOLDS.excellent ? 'excellent' : 'approved';
}

/** Marco teórico: aprobado, reprobado (sin intentos) o sin entregar. */
function buildTheoryActivity(attempts: ApiQuizAttempt[]): StudentActivityProgress {
  const isApproved = attempts.some((attempt) => attempt.aprobado);
  const exhausted = attempts.length >= DEFAULT_QUIZ_CONFIG.maxAttempts;
  return {
    activityId: THEORY_ACTIVITY_ID,
    title: 'Marco teórico',
    status: isApproved ? 'approved' : exhausted ? 'failed' : 'not-submitted',
    grade: attempts.length > 0 ? Math.max(...attempts.map((attempt) => Number(attempt.nota))) : null,
    attemptsUsed: attempts.length,
    maxAttempts: DEFAULT_QUIZ_CONFIG.maxAttempts,
    // El marco teórico no tiene plazo por defecto.
    deadline: null,
  };
}

function buildWorkshopActivity(
  workshop: WorkshopLimits,
  reflection: ApiReflection | undefined,
  evaluation: ApiEvaluation | undefined,
): StudentActivityProgress {
  return {
    activityId: workshop.id,
    title: workshop.title,
    status: getWorkshopStatus(evaluation),
    grade: evaluation ? Number(evaluation.nota) : null,
    attemptsUsed: reflection?.intentos_usados ?? 0,
    maxAttempts: workshop.maxAttempts,
    deadline: workshop.deadline,
    // Entregado y aún sin nota: no es "no entregado" ni está atrasado.
    isPendingReview: !evaluation && reflection !== undefined && reflection.estado !== 'draft',
  };
}

/** Nombre con el que se ordena la lista: el nombre, o el correo si no tiene. */
function sortKey(student: StudentProgress): string {
  return student.name ?? student.email;
}

// ─────────────────────────────────────────────
// Servicio público
// ─────────────────────────────────────────────

/** Servicio del panel docente. Los hooks llaman a este objeto; las vistas no (regla R4). */
export const teacherDashboardService = {
  /** Devuelve el avance de todos los estudiantes activos. */
  async fetchDashboard(): Promise<TeacherDashboardData> {
    const [students, reflections, evaluations, quizAttempts, serverWorkshops, defaults] =
      await Promise.all([
        apiRequest<ApiStudent[]>('/estudiantes/'),
        apiRequest<ApiReflection[]>('/reflexiones/'),
        apiRequest<ApiEvaluation[]>('/evaluaciones/'),
        apiRequest<ApiQuizAttempt[]>('/intentos-cuestionario/'),
        apiRequest<ApiWorkshop[]>('/talleres/'),
        criticalIncidentService.fetchWorkshopPacingDefaults(),
      ]);

    const workshops: WorkshopLimits[] = defaults
      .slice()
      .sort((a, b) => a.number - b.number)
      .map(({ number, id, title, deadline, maxAttempts }) => ({
        number,
        id,
        title,
        deadline,
        maxAttempts:
          serverWorkshops.find((item) => item.numero === number)?.intentos_maximos ?? maxAttempts,
      }));

    const rows = students
      .map((student): StudentProgress => {
        const own = <T extends { estudiante: number }>(items: T[]) =>
          items.filter((item) => item.estudiante === student.id);
        const ownReflections = own(reflections);
        const ownEvaluations = own(evaluations);

        return {
          id: student.correo,
          name: student.nombre || null,
          email: student.correo,
          activities: [
            buildTheoryActivity(own(quizAttempts)),
            ...workshops.map((workshop) =>
              buildWorkshopActivity(
                workshop,
                ownReflections.find((item) => item.numero_taller === workshop.number),
                ownEvaluations.find((item) => item.numero_taller === workshop.number),
              ),
            ),
          ],
        };
      })
      .sort((a, b) => sortKey(a).localeCompare(sortKey(b), 'es'));

    return { students: rows, generatedAt: new Date().toISOString() };
  },
};
