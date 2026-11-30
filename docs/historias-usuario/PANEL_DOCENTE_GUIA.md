# Panel docente: seguimiento de estudiantes (`/docente`)

El panel principal del profesor guía muestra, por estudiante, su avance en el
marco teórico y en los talleres 1 a 4, con resumen, filtros por situación y
tabla (tarjetas en móvil). Lee los datos de la API de Django (F-8).

## De dónde salen los datos

| Dato | De dónde sale |
|---|---|
| Estudiantes activos, nombre y correo | `GET /estudiantes/` |
| Envíos e impulsos usados | `GET /reflexiones/` |
| Nota y desempeño | `GET /evaluaciones/` |
| Marco teórico | `GET /intentos-cuestionario/` (vacío hasta F-5) |
| Intentos máximos | `GET /talleres/` |
| Plazos | Los mismos que ven los estudiantes (pasan al servidor con F-4) |

El estudiante ya no publica un resumen de su avance: el panel lo arma con lo que
guarda el servidor.

## Cómo se calcula lo que se muestra

`teacherDashboardService.fetchDashboard` une los datos y `useTeacherDashboard`
calcula la situación.

- **Marco teórico:** aprobado si algún intento aprobó; reprobado si usó todos
  los intentos sin aprobar; si no, no entregado.
- **Talleres:** reprobado si la evaluación lo dice. Aprobado con nota de 5,0 o
  más es sobresaliente; con menos, aprobado. Sin evaluación, no entregado.
- **Por revisar:** lo enviado sin nota cuenta como entregado y no como atrasado.
- **Situación:** plazo vencido (alguna actividad sin entregar con plazo
  pasado), completado (las 5 actividades aprobadas) o en curso.
- Un estudiante sin envíos aparece igual, con sus actividades sin entregar; sin
  nombre cargado, se muestra "Sin nombre registrado".

## Para que funcione

1. Backend encendido y `VITE_API_URL` en el `.env`.
2. La cuenta docente debe estar en la whitelist con rol `teacher` y activa.
3. Los estudiantes deben estar en la whitelist con rol `student`.

## Pendientes y limitaciones

| Tema | Detalle |
|---|---|
| Marco teórico | Figura sin entregar hasta que el cuestionario se guarde en el servidor (F-5) |
| Plazos | El panel usa los plazos fijos de los talleres, no la configuración de `/docente/plazos` (F-4, ver [`HU06_GUIA.md`](./HU06_GUIA.md)) |
| Límite aprobado / sobresaliente | `AI_GUIDELINES` §4 pone el 5.0 en ambos rangos. Se decidió provisoriamente que 5.0 es sobresaliente (`GRADE_THRESHOLDS.excellent`). Confirmar con la cliente |
| Todos los docentes ven a todos | No hay secciones ni asignación de profesor guía |
| `StatCard` copiada | Está en tres features (whitelist, work-pacing, teacher-dashboard); moverla a `src/components/` (regla R2) cuando el equipo lo acuerde |
| Lectura completa | La API entrega las listas enteras; con muchos estudiantes habría que paginar |
