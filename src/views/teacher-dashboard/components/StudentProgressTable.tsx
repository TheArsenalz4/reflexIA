import { AlertCircle, CheckCircle2, Clock } from 'lucide-react'
import { type ReactNode } from 'react'

import Table, { type Column } from '../../../components/Table'
import type { StudentActivityProgress, StudentProgress } from '../../../models/teacherDashboard'
import type { StudentSituation } from '../hooks/useTeacherDashboard'
import PerformanceBadge from './PerformanceBadge'

/* ------------------------------------------------
   StudentProgressTable — panel docente

   Seguimiento de los estudiantes: situación general y
   avance en el marco teórico y los talleres 1 a 4.

   En escritorio y tablet usa la tabla global. En móvil la
   tabla global apilaría 7 filas por estudiante, con mucho
   texto junto; por eso aquí se muestra una tarjeta propia,
   con el estudiante arriba y sus actividades en una lista
   corta. Mientras carga o si no hay filas, se usa siempre
   la tabla global, que ya maneja esos dos estados.
   ------------------------------------------------ */

interface StudentProgressTableProps {
  students: StudentProgress[]
  /** Situación de cada estudiante (viene del hook). */
  getSituation: (student: StudentProgress) => StudentSituation
  isLoading: boolean
  emptyMessage: string
}

/** Fila de la tabla: un estudiante con sus 5 actividades ya separadas. */
type Row = {
  id: string
  student: StudentProgress
  situation: StudentSituation
  theory: StudentActivityProgress
  workshop1: StudentActivityProgress
  workshop2: StudentActivityProgress
  workshop3: StudentActivityProgress
  workshop4: StudentActivityProgress
}

/** Nombre para mostrar; si el estudiante aún no tiene perfil, lo dice con claridad. */
function studentName(student: StudentProgress): string {
  return student.name ?? 'Sin nombre registrado'
}

/** Etiqueta e ícono de cada situación. */
const SITUATION_INFO: Record<StudentSituation, { label: string; icon: ReactNode; className: string }> = {
  overdue: {
    label: 'Plazo vencido',
    icon: <AlertCircle size={14} />,
    className: 'border border-texto/40 bg-bg text-texto',
  },
  'in-progress': {
    label: 'En curso',
    icon: <Clock size={14} />,
    className: 'bg-primary/10 text-primary',
  },
  completed: {
    label: 'Completado',
    icon: <CheckCircle2 size={14} />,
    className: 'bg-accent-ia/10 text-accent-ia',
  },
}

/**
 * Situación del estudiante. Va con ícono y texto, y sin rojo: el rojo
 * es solo para el desempeño reprobado (AI_GUIDELINES §4).
 */
function SituationBadge({ situation }: { situation: StudentSituation }) {
  const { label, icon, className } = SITUATION_INFO[situation]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}
    >
      <span aria-hidden="true">{icon}</span>
      {label}
    </span>
  )
}

/** Estado de la actividad; lo enviado sin nota se muestra "Por revisar". */
function ActivityStatus({ activity }: { activity: StudentActivityProgress }) {
  if (!activity.isPendingReview) return <PerformanceBadge status={activity.status} />
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-texto">
      <span className="shrink-0 text-primary" aria-hidden="true">
        <Clock size={16} />
      </span>
      Por revisar
    </span>
  )
}

/** Celda de una actividad: estado, nota (si tiene) e intentos usados. */
function ActivityCell({ activity }: { activity: StudentActivityProgress }) {
  return (
    <span className="inline-flex flex-col items-end gap-0.5 md:items-start">
      <ActivityStatus activity={activity} />
      {activity.grade !== null && (
        <span className="text-xs text-texto/70">Nota {activity.grade.toFixed(1)}</span>
      )}
      <span className="text-xs text-texto/60">
        Intentos {activity.attemptsUsed} de {activity.maxAttempts}
      </span>
    </span>
  )
}

/** Una actividad en la tarjeta móvil: título y estado en una línea, nota e intentos debajo. */
function MobileActivityRow({ activity }: { activity: StudentActivityProgress }) {
  return (
    <li className="flex items-start justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-texto">{activity.title}</p>
        <p className="text-xs text-texto/60">
          {activity.grade !== null && `Nota ${activity.grade.toFixed(1)} · `}
          Intentos {activity.attemptsUsed} de {activity.maxAttempts}
        </p>
      </div>
      <ActivityStatus activity={activity} />
    </li>
  )
}

/** Tarjeta de un estudiante para móvil: quién es, su situación y sus 5 actividades. */
function MobileStudentCard({ row }: { row: Row }) {
  return (
    <article className="rounded-xl border border-border bg-surface p-4">
      {/* Arriba: nombre y correo; la situación va debajo para que no se apriete. */}
      <header className="space-y-2">
        <div>
          <h3 className="font-heading text-base font-semibold text-texto">{studentName(row.student)}</h3>
          <p className="break-all text-xs text-texto/60">{row.student.email}</p>
        </div>
        <SituationBadge situation={row.situation} />
      </header>

      {/* Lista de actividades, separadas por una línea suave. */}
      <ul className="mt-2 divide-y divide-border/60">
        {row.student.activities.map((activity) => (
          <MobileActivityRow key={activity.activityId} activity={activity} />
        ))}
      </ul>
    </article>
  )
}

/** Columna de una actividad: cambia solo su título y la actividad que muestra. */
function activityColumn(
  key: 'theory' | 'workshop1' | 'workshop2' | 'workshop3' | 'workshop4',
  label: string,
): Column<Row> {
  return {
    key,
    label,
    render: (_, row) => <ActivityCell activity={row[key]} />,
  }
}

const columns: Column<Row>[] = [
  {
    key: 'student',
    label: 'Estudiante',
    render: (_, row) => (
      <span className="flex flex-col items-end md:items-start">
        <span className="font-medium text-texto">{studentName(row.student)}</span>
        <span className="break-all text-xs text-texto/60">{row.student.email}</span>
      </span>
    ),
  },
  {
    key: 'situation',
    label: 'Situación',
    render: (_, row) => <SituationBadge situation={row.situation} />,
  },
  activityColumn('theory', 'Marco teórico'),
  activityColumn('workshop1', 'Taller 1'),
  activityColumn('workshop2', 'Taller 2'),
  activityColumn('workshop3', 'Taller 3'),
  activityColumn('workshop4', 'Taller 4'),
]

export default function StudentProgressTable({
  students,
  getSituation,
  isLoading,
  emptyMessage,
}: StudentProgressTableProps) {
  // Cada estudiante trae sus 5 actividades en orden: marco teórico y talleres 1 a 4.
  const rows: Row[] = students.map((student) => {
    const [theory, workshop1, workshop2, workshop3, workshop4] = student.activities
    return {
      id: student.id,
      student,
      situation: getSituation(student),
      theory,
      workshop1,
      workshop2,
      workshop3,
      workshop4,
    }
  })

  // Mientras carga o si no hay filas, la tabla global muestra el skeleton o el mensaje vacío.
  if (isLoading || rows.length === 0) {
    return <Table columns={columns} data={rows} isLoading={isLoading} emptyMessage={emptyMessage} rowKey="id" />
  }

  return (
    <>
      {/* Tablet y escritorio: tabla. */}
      <div className="hidden md:block">
        <Table columns={columns} data={rows} emptyMessage={emptyMessage} rowKey="id" />
      </div>

      {/* Móvil: una tarjeta por estudiante. */}
      <div className="space-y-3 md:hidden">
        {rows.map((row) => (
          <MobileStudentCard key={row.id} row={row} />
        ))}
      </div>
    </>
  )
}
