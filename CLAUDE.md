# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

ReflexIA es una aplicación web (React 18 + TypeScript + Vite + Tailwind v3) de práctica profesional pedagógica. Los datos compartidos van a la API de Django del repositorio hermano `reflexIA_BackEnd`; **Firebase se quitó del proyecto** (no volver a agregarlo). El cuestionario del marco teórico también usa la API: el servidor corrige y calcula la nota (`/intentos-cuestionario/rendir/`).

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

**Rutas y layouts.** `src/App.tsx` define rutas anidadas por rol (`/admin`, `/docente`, `/estudiante`) y las rutas públicas `/iniciar-sesion`, `/crear-contrasena` (enlace del correo, con `uid` y `token`) y `/recuperar-contrasena`. La guarda `RequireStudent` (alias `RequireAuth`) protege las rutas según `allowedRoles`. Cada rol tiene un layout en `src/layouts/` con cabecera (que muestra el nombre del usuario activo, o su correo si aún no lo escribe, el enlace "Mi cuenta" y el botón de salida) y menú lateral de 240 px (`w-60`). Los tres muestran `WelcomeNameModal`, que pide nombre y apellido (obligatorio) si la sesión no tiene nombre.
- `/<rol>/mi-cuenta`: "Mi cuenta" de cada rol (`AccountView`): corregir el nombre y cambiar la contraseña.
- `/admin` → `/admin/whitelist`: Gestión de la whitelist (`WhiteListView`).
- `/docente/reflexiones`: Revisión, edición y validación de la retroalimentación de la IA (`ReflectionsView`, HU-02).
- `/docente/innovaciones`: Biblioteca de innovaciones, compartida con estudiantes (`InnovationsView`, HU-07).
- `/docente`: Panel de seguimiento de estudiantes (`TeacherDashboardView`), con datos de la API leídos por `services/teacherDashboardService.ts`.
- `/docente/plazos`: Regulación de plazos e intentos (`DeadlinesView`, HU-06).
- `/estudiante`: Dashboard de progreso (`StudentDashboardView`).
- `/estudiante/marco-teorico`: Evaluación diagnóstica (`TheoryQuizView`, HU-04).
- `/estudiante/talleres`: Repositorio de talleres con bloqueo condicional (`RepositoryView`).
- `/estudiante/talleres/:workshopId`: Asistente guiado de incidentes críticos (`CriticalIncidentView`, HU-03), con el panel "El Impulso" (HU-02).
- `/estudiante/innovaciones`: Biblioteca de innovaciones pedagógicas (`InnovationsView`, HU-07).

**Cadena de capas de cada feature.** El patrón estándar es:
`models/<feature>.ts` (tipos y contratos) → `services/<feature>Service.ts` (`apiClient` para la API de Django, o almacenamiento local particionado por usuario en lo que falta migrar) → `views/<feature>/hooks/` (toda la lógica y estado) → `views/<feature>/components/` (solo presentación) → `<Feature>View.tsx`.

- Las vistas y componentes nunca llaman al servicio directamente, solo a través de hooks (regla R4).
- `models/theoryQuiz.ts`, `models/whitelist.ts`, `models/criticalIncident.ts` y `models/reflection.ts` son los contratos entre features.
- Claves base de talleres: `reflexia_theory_attempts`, `reflexia_theory_approval`, `reflexia_incident_drafts` (solo el paso actual y `answers`), `reflexia_incident_results`, `reflexia_reflection_reviews`, etc. Todas se particionan por el identificador del usuario (hoy, su correo) con `utils/userStorage.ts`.

**Dependencia HU-03 (incidentes) → HU-04 (marco teórico).** Los talleres solo se desbloquean si el estudiante aprobó el marco teórico. Se consulta en un único punto: `views/critical-incidents/hooks/useTheoryGate.ts`, invocando a `theoryQuizService.getApprovalStatus()`.

**Invariante de HU-03.** Guardar un borrador **nunca** descuenta intentos de revisión: `criticalIncidentService.saveDraft` solo envía los textos y las respuestas a `/reflexiones/`. Lo que sí descuenta 1 intento es pedir un impulso a la IA (`criticalIncidentService.requestImpulse`, HU-02), y lo descuenta el servidor (`POST /reflexiones/<id>/pedir-impulso/`).

**Panel docente (datos reales).** Se arma con `/estudiantes/`, `/reflexiones/`, `/evaluaciones/`, `/intentos-cuestionario/` y `/talleres/`. Detalle en [`PANEL_DOCENTE_GUIA.md`](./docs/historias-usuario/PANEL_DOCENTE_GUIA.md).

**HU-02 (retroalimentación con IA).** Los impulsos los genera el **backend con Groq**, en una sola llamada (`POST /reflexiones/<id>/pedir-impulso/`) que evalúa con la rúbrica del taller, guarda y descuenta el intento; la IA **nunca redacta ni corrige** el texto del alumno. La IA va solo por el backend: no usar variables `VITE_` con claves. Cada pista dice su pregunta (`paso`: campo del relato o `guiding-N`, traducido con `utils/apiSteps.ts`) y su criterio. El profesor ve la rúbrica por niveles y la nota sugerida, revisa los trabajos enviados (`/reflexiones/`), guarda sus orientaciones (`/retroalimentaciones/`) y al validar guarda la nota oficial (`/evaluaciones/`). Detalle en [`HU02_GUIA.md`](./docs/historias-usuario/HU02_GUIA.md).

## Convenciones de diseño y código

- **Estilos:** Tailwind CSS con tokens institucionales. Los componentes de `theory-verification`, `admin-whitelist` y `work-pacing` están completamente migrados a Tailwind con iconos vectoriales de `lucide-react`.
- **Rojo:** Reservado exclusivamente como color semántico de desempeño (`perf-fail`), nunca para errores de formulario o botones comunes.
- **Diseño adaptable:** Móvil primero desde 360 px; para distribuciones en dos columnas con menú lateral usa `xl`.
- **Resiliencia:** La aplicación cuenta con un `ErrorBoundary` global en `src/main.tsx` y blindaje en `userStorage.ts` y `workPacingService.ts` ante cuotas de almacenamiento o recargas de página.

## Estado de integración

- **HU-01 (Whitelist):** Conectada a la API de Django (`/usuarios/`, F-3) con 3 roles (`student`, `teacher`, `admin`), 6 métricas de resumen (incluye invitaciones pendientes), carga masiva con bloqueo preventivo, revocar/restablecer y **eliminar definitivamente** (CAM-24: se confirma escribiendo el correo y borra en cascada sus intentos, reflexiones y notas). Autorizar un correo crea su cuenta en el backend, sin contraseña, y le envía una invitación por correo (Brevo) para crearla. Los correos que aún no la crean muestran "Invitación pendiente" y el botón "Reenviar invitación"; si una invitación no sale, el correo igual queda autorizado y el aviso lo dice. Detalle en [`HU01_GUIA.md`](./docs/historias-usuario/HU01_GUIA.md).
- **HU-02 (Retroalimentación con IA):** Panel docente en `/docente/reflexiones` para revisar, editar y validar, con la rúbrica por niveles (1 a 4), el puntaje, la nota sugerida y el criterio de cada pista. Panel "El Impulso" en los 4 talleres, con contador de intentos; para pedirlo, cada pregunta del taller necesita 50 caracteres. IA real con Groq desde el backend; los errores del servidor muestran su mensaje y no descuentan. Pendiente: la evaluación de la IA es inestable y faltan los textos de cada nivel de la rúbrica (checklist, sección 11).
- **HU-03 (Incidentes críticos):** Asistente paso a paso con referencias bibliográficas y autoguardado de borradores. Textos, respuestas, impulsos e intentos van a la API (F-6). El estudiante usa la **plantilla de taller por defecto**: la configuración docente (HU-09) no le llega hasta que el backend la guarde (B-9).
- **HU-04 (Marco teórico):** Banco de 30 preguntas (10 por intento), temporizador y resultados; aprobación con 8 de 10, 9 intentos en bloques con nota máxima 7,0 / 5,0 / 4,0 y bloqueo al agotarlos (DEC-15); bloqueo condicional de talleres. Contra la API (F-5): preguntas desde `/preguntas/` sin la respuesta correcta y corrección en el servidor; al terminar se muestra cuántas fueron correctas e incorrectas, no cuáles. Falta que el docente pueda habilitar al estudiante bloqueado.
- **HU-05 (Datos sensibles):** Al apretar "Detectar datos sensibles": primero las reglas locales (`localSensitiveDataService`) y, si no encuentran nada, la IA del backend (`POST /talleres/<id>/revisar-datos/`, Groq). Se muestran solo las preguntas con datos; si la IA no revisa, se avisa y se deja confirmar. "Enviar trabajo a revisión" no tiene revisión en el backend.
- **HU-06 (Plazos e intentos):** Panel docente en `/docente/plazos` con límites de intentos y fechas de entrega.
- **HU-07 (Biblioteca de innovaciones):** Casos publicados de `/innovaciones/`, con búsqueda, filtro por categoría y detalle. La publicación de trabajos de estudiantes está pendiente (B-9).
- **HU-09 (Estructura de talleres):** Pantalla oculta (sin ruta) hasta que el backend guarde la configuración (B-9).
- **Panel docente (`/docente`):** Seguimiento semanal con 4 tarjetas de resumen, filtros por situación (todos, vencidos, en curso, completados) y tabla de avance por estudiante (tarjetas en móvil), contra la API. Pendiente: los plazos de `/docente/plazos` (F-4).
- **HU-08 (Autenticación multi-rol):** Login unificado en `/iniciar-sesion` contra la API de Django (token y whitelist) y redirección por perfil. La dirección de la API sale solo de `VITE_API_URL` (en desarrollo, `http://localhost:8000/api`); si falta, `apiClient` avisa con un error claro. Cerrar sesión también avisa al servidor (`POST /auth/salir/`). Si la API responde `sesion_vencida`, la sesión se cierra y el login lo avisa (`sessionNotice` de `AuthContext`); después de entrar se vuelve a la página donde estaba. El login muestra los intentos de contraseña que quedan y el bloqueo de la cuenta (`429`, código `locked`). Contraseñas por correo (CAM-05): crear con el enlace de la invitación (`/crear-contrasena`), recuperar desde el login (`/recuperar-contrasena`) y cambiar en "Mi cuenta"; servicio en `services/passwordService.ts`. El nombre se guarda con `PATCH /auth/yo/` (`updateName` del `AuthContext`). Detalle en [`HU08_GUIA.md`](./docs/historias-usuario/HU08_GUIA.md).
- **Pendientes:** todas las HU tienen su primera versión en frontend. Falta el backend (IA real, base de datos compartida entre cuentas) y los ajustes que lista cada guía `HU0X_GUIA.md`.
