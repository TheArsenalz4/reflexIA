# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

ReflexIA es una aplicación web (React 18 + TypeScript + Vite + Tailwind v3) de práctica profesional pedagógica. El inicio de sesión usa la API de Django del repositorio hermano `reflexIA_BackEnd`; **Firebase está en retirada** (no agregar usos nuevos): la administración de la whitelist ya usa la API (`/usuarios/`); el seguimiento docente y otros datos aún apuntan a Cloud Firestore y no funcionan hasta migrarlos a esa API; los borradores e impulsos de los talleres ya usan la API (F-6); los cuestionarios diagnósticos y los resultados simulados de los talleres emplean persistencia en `localStorage` particionada de forma segura por UID mediante `utils/userStorage.ts`.

Contexto, requisitos (RF/RNF) y reglas del equipo, que debes respetar en todo cambio:

@AI_GUIDELINES.md

`README.md` contiene el estado detallado de las HU y el mapa de rutas.

## Comandos

```bash
npm run dev            # Servidor de desarrollo (Vite)
npm run lint           # Verificación de tipos TypeScript (tsc --noEmit)
npm run build          # Compilación completa (tsc && vite build)
npm test               # Pruebas con Jest + React Testing Library
npx jest src/services/apiClient.test.ts   # Un archivo
npx jest -t "nombre de la prueba"          # Por nombre
```

**Pruebas:** **Jest + React Testing Library**, en `*.test.ts(x)` junto al archivo que prueban. Configuración en `jest.config.cjs` (jsdom y ts-jest) y `src/setupTests.ts` (comparadores de `@testing-library/jest-dom`). Las pruebas importan `describe`, `it`, `expect` y `jest` desde `@jest/globals`. Jest no entiende `import.meta.env`: **toda lectura de variables de entorno pasa por `src/config/env.ts`**, que en las pruebas se reemplaza por `src/config/env.jest.ts` (lee `process.env`). No usar `import.meta.env` fuera de `env.ts`. Catálogo de pruebas y convenciones (fetch simulado, `jest.mock`, `AuthContext.Provider`) en [`docs/pruebas.md`](./docs/pruebas.md): al agregar una prueba, agregar su fila ahí.

**Despliegue:** frontend en **Vercel** y backend (Django) en **Render**, ambos en plan gratuito. La URL de la API llega solo por `VITE_API_URL`. Guía: `docs/integracion-y-despliegue.md` del repo `reflexIA_BackEnd`.

- **`npm run lint`**: Ejecuta `tsc --noEmit`, asegurando que no existan errores de tipos.
- `tsconfig.json` es estricto con `noUnusedLocals` y `noUnusedParameters`: cualquier import o variable no utilizada romperá la compilación.
- No hay alias `@/`. Usa siempre rutas relativas (ej. `../../models/whitelist`).

## Arquitectura

**Rutas y layouts.** `src/App.tsx` define rutas anidadas por rol (`/admin`, `/docente`, `/estudiante`) y la ruta pública `/iniciar-sesion`. La guarda `RequireStudent` (alias `RequireAuth`) protege las rutas según `allowedRoles`. Cada rol tiene un layout en `src/layouts/` con cabecera (que muestra el email del usuario activo y botón de salida) y menú lateral de 240 px (`w-60`).
- `/admin` → `/admin/whitelist`: Gestión de la whitelist (`WhiteListView`).
- `/docente/reflexiones`: Revisión, edición y validación de la retroalimentación de la IA (`ReflectionsView`, HU-02).
- `/docente/innovaciones`: Biblioteca de innovaciones, compartida con estudiantes (`InnovationsView`, HU-07).
- `/docente`: Panel de seguimiento de estudiantes (`TeacherDashboardView`), con datos reales de Firestore leídos por `services/teacherDashboardService.ts`.
- `/docente/plazos`: Regulación de plazos e intentos (`DeadlinesView`, HU-06).
- `/estudiante`: Dashboard de progreso (`StudentDashboardView`).
- `/estudiante/marco-teorico`: Evaluación diagnóstica (`TheoryQuizView`, HU-04).
- `/estudiante/talleres`: Repositorio de talleres con bloqueo condicional (`RepositoryView`).
- `/estudiante/talleres/:workshopId`: Asistente guiado de incidentes críticos (`CriticalIncidentView`, HU-03), con el panel "El Impulso" (HU-02).
- `/estudiante/innovaciones`: Biblioteca de innovaciones pedagógicas (`InnovationsView`, HU-07).

**Cadena de capas de cada feature.** El patrón estándar es:
`models/<feature>.ts` (tipos y contratos) → `services/<feature>Service.ts` (`apiClient` para la API de Django, Firestore en lo que falta migrar, o almacenamiento local particionado por UID para talleres) → `views/<feature>/hooks/` (toda la lógica y estado) → `views/<feature>/components/` (solo presentación) → `<Feature>View.tsx`.

- Las vistas y componentes nunca llaman al servicio directamente, solo a través de hooks (regla R4).
- `models/theoryQuiz.ts`, `models/whitelist.ts`, `models/criticalIncident.ts` y `models/reflection.ts` son los contratos entre features.
- Claves base de talleres: `reflexia_theory_attempts`, `reflexia_theory_approval`, `reflexia_incident_drafts` (solo el paso actual y `answers`), `reflexia_incident_results`, `reflexia_reflection_reviews`, etc. Todas se particionan por el identificador del usuario (hoy, su correo) con `utils/userStorage.ts`.

**Dependencia HU-03 (incidentes) → HU-04 (marco teórico).** Los talleres solo se desbloquean si el estudiante aprobó el marco teórico. Se consulta en un único punto: `views/critical-incidents/hooks/useTheoryGate.ts`, invocando a `theoryQuizService.getApprovalStatus()`.

**Invariante de HU-03.** Guardar un borrador **nunca** descuenta intentos de revisión: `criticalIncidentService.saveDraft` solo envía los cuatro textos a `/reflexiones/`. Lo que sí descuenta 1 intento es pedir un impulso a la IA (`criticalIncidentService.requestImpulse`, HU-02), y lo descuenta el servidor (`POST /reflexiones/<id>/impulsos/`).

**Panel docente (datos reales).** Cada estudiante publica un resumen de su avance (solo números y estados, nunca el texto de los relatos) en `progress/{correo}` mediante `services/studentProgressService.ts`, que los servicios de talleres y marco teórico llaman con `sync()` cuando algo cambia. La colección `profiles` (nombre) se carga a mano. La colección `evaluations` (notas y resultados, que solo escriben los docentes) la escribe `services/studentEvaluationService.ts` cuando el profesor valida una reflexión, y también admite carga manual. Los borradores, relatos y la aprobación siguen en `localStorage`. Las reglas están en `firestore.rules`; los campos a cargar, en [`docs/configuracion/panel-docente-datos.md`](./docs/configuracion/panel-docente-datos.md).

**HU-02 (retroalimentación con IA).** Los impulsos los genera `utils/impulseGenerator.ts`, una simulación local sin red que **nunca redacta ni corrige** el texto del alumno. El panel docente trabaja con reflexiones de ejemplo (`views/reflections/data/reflections.ts`) porque el almacenamiento local por UID impide leer los envíos de otra cuenta. Cada reflexión de ejemplo está asignada al correo de una cuenta de prueba (`studentEmail`), y la pantalla muestra el nombre del estudiante leído de `profiles`. Al validar, `reflectionService.validate` guarda la nota oficial en Firestore (`evaluations/{correo}`) antes de marcar la reflexión como validada; los impulsos editados, el comentario y la nota en borrador quedan en `localStorage`. Firestore manda sobre la nota: una reflexión solo figura como validada si su nota está en Firestore (`resolveReview`). La propuesta original de la IA (`aiFeedback`) nunca se modifica: sirve para auditar. Detalle en [`HU02_GUIA.md`](./docs/historias-usuario/HU02_GUIA.md).

## Convenciones de diseño y código

- **Estilos:** Tailwind CSS con tokens institucionales. Los componentes de `theory-verification`, `admin-whitelist` y `work-pacing` están completamente migrados a Tailwind con iconos vectoriales de `lucide-react`.
- **Rojo:** Reservado exclusivamente como color semántico de desempeño (`perf-fail`), nunca para errores de formulario o botones comunes.
- **Diseño adaptable:** Móvil primero desde 360 px; para distribuciones en dos columnas con menú lateral usa `xl`.
- **Resiliencia:** La aplicación cuenta con un `ErrorBoundary` global en `src/main.tsx` y blindaje en `userStorage.ts` y `workPacingService.ts` ante cuotas de almacenamiento o recargas de página.

## Estado de integración

- **HU-01 (Whitelist):** Conectada a la API de Django (`/usuarios/`, F-3) con 3 roles (`student`, `teacher`, `admin`), 5 métricas de resumen, carga masiva con bloqueo preventivo, revocar/restablecer y **eliminar definitivamente** (CAM-24: se confirma escribiendo el correo y borra en cascada sus intentos, reflexiones y notas). Autorizar un correo crea su cuenta en el backend, sin contraseña: la pone el administrador en `/admin/` de Django. Detalle en [`HU01_GUIA.md`](./docs/historias-usuario/HU01_GUIA.md).
- **HU-02 (Retroalimentación con IA):** Panel docente en `/docente/reflexiones` para revisar, editar y validar los impulsos, y panel "El Impulso" en el asistente del estudiante con contador de intentos. Los relatos y los impulsos son simulados; la nota oficial que asigna el docente se guarda en Firestore.
- **HU-03 (Incidentes críticos):** Asistente paso a paso con referencias bibliográficas y autoguardado de borradores. Textos, impulsos e intentos van a la API (F-6). El estudiante usa la **plantilla de taller por defecto**: la configuración docente (HU-09) no le llega hasta que el backend la guarde (B-9).
- **HU-04 (Marco teórico):** Banco de 30 preguntas (10 por intento), temporizador y resultados; aprobación con 8 de 10, 9 intentos en bloques con nota máxima 7,0 / 5,0 / 4,0 y bloqueo al agotarlos (DEC-15); bloqueo condicional de talleres. Falta que el docente pueda habilitar al estudiante bloqueado.
- **HU-05 (Datos sensibles):** Detección en frontend vía OpenRouter con rotación automática de modelos gratuitos.
- **HU-06 (Plazos e intentos):** Panel docente en `/docente/plazos` con límites de intentos y fechas de entrega.
- **HU-07 (Biblioteca de innovaciones):** Catálogo categorizado con búsqueda, filtros y detalle, para estudiantes y profesores.
- **Panel docente (`/docente`):** Seguimiento semanal con 4 tarjetas de resumen, filtros por situación (todos, vencidos, en curso, completados) y tabla de avance por estudiante (tarjetas en móvil). Lee datos reales de Firestore (`teacherDashboardService`): estudiantes de la colección `whitelist` de Firestore (`/usuarios/` es solo para el administrador; F-8 usará `/estudiantes/`) cruzados por correo con `progress`, `profiles` y `evaluations`. Pendientes: los plazos e intentos máximos siguen siendo los fijos de los talleres (no lee `/docente/plazos`), y las notas solo llegan desde las reflexiones de ejemplo asignadas a cuentas de prueba (o por carga manual), porque los relatos reales aún no están en Firestore. Detalle en [`PANEL_DOCENTE_GUIA.md`](./docs/historias-usuario/PANEL_DOCENTE_GUIA.md).
- **HU-08 (Autenticación multi-rol):** Login unificado en `/iniciar-sesion` contra la API de Django (token y whitelist) y redirección por perfil. La dirección de la API sale solo de `VITE_API_URL` (en desarrollo, `http://localhost:8000/api`); si falta, `apiClient` avisa con un error claro. Cerrar sesión también avisa al servidor (`POST /auth/salir/`). Si la API responde `sesion_vencida`, la sesión se cierra y el login lo avisa (`sessionNotice` de `AuthContext`); después de entrar se vuelve a la página donde estaba. El login muestra los intentos de contraseña que quedan y el bloqueo de la cuenta (`429`, código `locked`). Detalle en [`HU08_GUIA.md`](./docs/historias-usuario/HU08_GUIA.md).
- **Pendientes:** todas las HU tienen su primera versión en frontend. Falta el backend (IA real, base de datos compartida entre cuentas) y los ajustes que lista cada guía `HU0X_GUIA.md`.
