# Checklist del estado de la aplicación

Lista para corroborar, antes de la entrega a la cliente, que ReflexIA hace lo
que se acordó. Cada punto dice cómo está **según el código** del frontend y del
backend al 06-12-2026 (`main` de ambos repositorios); las secciones 4, 10 y 11
se actualizaron el 08-12-2026 con la IA real (rama `feature/hu-02-ia-groq`).
Marcar la casilla cuando alguien lo pruebe a mano en el sitio publicado.

**Leyenda**

| Marca | Significado |
|---|---|
| ✅ | Implementado y revisado en el código. Falta probarlo a mano. |
| 🟡 | Funciona en parte; la nota dice qué falta. |
| ❌ | No existe todavía. |
| ❓ | Depende de una decisión de la profesora (ver sección 13). |
| 👁️ | Solo se puede comprobar mirando la app (no se ve en el código). |

**Sitio:** https://reflex-ia-iota.vercel.app · **API:** https://reflexia-backend.onrender.com/api
(Render, plan gratuito: la primera petición tras un rato sin uso puede tardar
en responder mientras el servidor despierta). La base de producción es TiDB.

---

## 1. Acceso e inicio de sesión (HU-08, RNF-02)

- [ ] ✅ La landing (`/`) es pública y lleva a iniciar sesión.
- [ ] ✅ Solo se acepta correo institucional `@ucen.cl`.
- [ ] ✅ Además, el correo debe estar en la whitelist y activo.
- [ ] ✅ Cada rol entra a su panel: `/estudiante`, `/docente` o `/admin`.
- [ ] ✅ Una cuenta no puede abrir las rutas de otro rol (también lo bloquea la API).
- [ ] ✅ Con contraseña incorrecta, el login muestra los intentos que quedan; tras 5 fallos la cuenta se bloquea unos minutos.
- [ ] ✅ Si la sesión vence, se cierra, el login lo avisa y al volver a entrar se regresa a la página anterior.
- [ ] ✅ Cerrar sesión también avisa al servidor.
- [ ] ✅ Ningún formulario pide RUT.
- [ ] ✅ Al autorizar un correo le llega una invitación para crear su contraseña; se recupera desde el login y se cambia en "Mi cuenta" (CAM-05).
- [ ] ✅ La primera vez que alguien entra sin nombre, un modal obligatorio le pide nombre y apellido; se corrigen en "Mi cuenta".
- [ ] 🟡 En producción faltan las variables de Brevo en Render y la prueba con un correo `@ucen.cl` real.

## 2. Administración de la whitelist (HU-01, RF-01)

- [ ] ✅ Agregar un correo con su rol (`student`, `teacher`, `admin`); al hacerlo se crea su cuenta en el backend.
- [ ] ✅ Carga masiva con vista previa; si hay errores, no deja cargar.
- [ ] ✅ Búsqueda y filtros; 5 métricas de resumen.
- [ ] ✅ Revocar y restablecer el acceso al instante.
- [ ] ✅ Eliminar definitivamente, confirmando con el correo; borra también sus intentos, reflexiones y notas.
- [ ] ✅ La whitelist de cada semestre la carga el administrador (decidido).
- [ ] 🟡 En producción solo hay cuentas de prueba del equipo; falta cargar los correos reales (B-5).

## 3. Marco teórico (HU-04, RF-04)

- [ ] ✅ Es obligatorio: los talleres están bloqueados hasta aprobarlo.
- [ ] ✅ Cada intento trae 10 preguntas al azar de un banco de 30, con 15 minutos.
- [ ] ✅ Se aprueba con 8 de 10.
- [ ] ✅ Hasta 9 intentos en 3 bloques de 3, con nota máxima 7,0, 5,0 y 4,0 (DEC-15). Al agotarlos queda bloqueado; la API también lo impide.
- [ ] ✅ Corrige el servidor; el estudiante ve cuántas respuestas acertó, no cuáles.
- [ ] 🟡 **Desbloquear a un estudiante lo hace el administrador** (decidido), pero hoy no hay un botón para eso: solo un superusuario de Django puede hacerlo, borrando los intentos del estudiante en `/admin/`. El rol `admin` de la app no entra a `/admin/` de Django.
- [ ] 🟡 El plazo e intentos del marco teórico que se configuran en `/docente/plazos` se guardan solo en ese navegador; el backend no tiene dónde guardarlos ni los aplica.
- [ ] ❓ La fórmula de la nota **no viene del material de la profesora**: su banco de preguntas no trae escala. El equipo propuso 1,0 a 7,0 con 60 % de exigencia más el tope del bloque (PEND-01, `calificacion.py`).

## 4. Talleres de incidentes críticos (HU-03, HU-02, HU-05)

- [ ] ✅ Son 4 talleres con los títulos, objetivos y productos de los documentos de la profesora.
- [ ] ✅ Se abren en orden: el siguiente se desbloquea con **4,0 o más** en el anterior (DEC-18).
- [ ] ✅ Asistente paso a paso con el marco teórico de cada taller en pantalla.
- [ ] ✅ El Taller 4 pide el DIPT (Diseño de Intervención Pedagógica Transformada) y la Matriz de Transformación Profesional.
- [ ] ✅ Guardar borrador **no** descuenta intentos.
- [ ] ✅ Pedir "El Impulso" descuenta 1 intento, y lo descuenta el servidor. Se ve el contador de intentos restantes.
- [ ] ✅ "El Impulso" está en los **4 talleres** y lo genera el backend con **Groq** (IA gratuita) en una sola llamada (`pedir-impulso/`). Evalúa todas las preguntas del taller con la rúbrica de la profesora. Las pistas son preguntas abiertas, cada una en su pregunta; no redacta ni corrige el texto.
- [ ] ✅ Para pedir un impulso, cada pregunta del taller necesita 50 caracteres (y todas suman como máximo 15.000). Los rechazos del servidor muestran su mensaje y no descuentan intentos.
- [ ] ✅ La **nota sugerida** sigue la rúbrica de la profesora: la IA propone un nivel de 1 a 4 por criterio y el servidor calcula la nota con su escala. El docente ve el nivel y la justificación de cada criterio; el estudiante no ve nota ni rúbrica. La nota oficial la pone el docente.
- [ ] ✅ Datos sensibles en dos capas, al apretar "Detectar datos sensibles": reglas locales y, si no encuentran nada, la IA del backend (`revisar-datos`), que atrapa nombres sueltos y apodos. Se muestran solo las preguntas con datos. Si la IA no revisa, se avisa y el estudiante sigue con su confirmación. Al pedir un impulso, el backend vuelve a revisar.
- [ ] 🟡 "Enviar trabajo a revisión" no tiene revisión en el backend (solo cambia el estado): su único filtro es la revisión del frontend.
- [ ] 🟡 La evaluación de la IA es inestable y poco calibrada (prueba del 08-12 en el Taller 2): un criterio bajó de nivel sin que cambiara su texto, no reconoció una respuesta mejorada, algunas pistas quedaron en otra pregunta y casi todo quedó en nivel 3. La rúbrica del backend no tiene los textos de cada nivel. Pasado al equipo del backend (sección 11).
- [ ] ❌ **GAP-05, cierre de plazos:** la fecha límite se guarda pero nada la revisa. Pasada la fecha, el estudiante puede seguir enviando; no hay nota 1,0 automática ni se abre el taller siguiente. Tampoco se cierra el taller al agotar los intentos.
- [ ] ⚠️ Revisar que Render tenga `IA_API_KEY`; sin ella el impulso responde 503 y la revisión de datos sensibles queda solo con las reglas. Las variables `OPENROUTER_*` ya no se usan.

## 5. Profesor guía (HU-02, HU-06, panel docente)

- [ ] ✅ `/docente/reflexiones`: ve la propuesta de la IA **antes** de validarla, la edita y guarda la nota oficial.
- [ ] ✅ `/docente/plazos`: fecha límite e intentos (1 a 3) de los talleres 1 a 4, guardados en la API.
- [ ] ✅ `/docente`: seguimiento semanal con 4 tarjetas, filtros por situación y tabla por estudiante (tarjetas en móvil). Lee los plazos de la API.
- [ ] ✅ **Todos los profesores guía ven a todos los estudiantes** (decidido: no hay secciones ni asignación).
- [ ] 🟡 El docente puede editar o quitar impulsos de la IA, pero no agregar uno nuevo.
- [ ] 🟡 No queda registro de qué docente validó cada nota ni de las notas anteriores.

## 6. Biblioteca de innovaciones (HU-07, RF-07)

- [ ] ✅ Visible para estudiantes y docentes, con búsqueda y detalle de cada caso.
- [ ] ❌ **Solo deben aparecer trabajos del Taller 4 con nota 6,5 o más** (reunión del 30-11, DEC-18). Hoy muestra 5 casos de ejemplo cargados en el backend. El modelo `Innovacion` no guarda taller, nota ni el trabajo de origen (B-9).
- [ ] ❓ El filtro por categoría pierde sentido con esa regla: los trabajos del Taller 4 no traen categoría y serán pocos. Decidir si se quita.
- [ ] ❓ Si la publicación es automática o la hace el profesor guía, y el consentimiento del estudiante (ver sección 13).

## 7. Panel del estudiante

- [ ] ✅ Muestra su progreso por etapas: marco teórico y talleres.
- [ ] 👁️ Desde el panel se llega en 2 clics o menos al marco teórico y a cualquier taller (RNF-04).
- [ ] ✅ La evaluación final (propuesta de innovación) es el producto del Taller 4, el DIPT; no es una etapa aparte. La rueda 360° se descartó.
- [ ] 🟡 El encabezado no muestra datos del curso (asignatura, profesor guía); el sistema no los guarda.

## 8. Landing

- [ ] ✅ Propósito, objetivo, Regla de Oro y niveles de reflexión (Sparks-Langer y Colton), con "Reflexión Crítica" que incluye "y/o a la sociedad".
- [ ] ✅ Los enlaces "Ver vista…" de las cards de roles quedan a la misma altura.
- [ ] ✅ Créditos de los 4 estudiantes (ICCI, UCEN) en el pie de página.
- [ ] ❓ Agregar a los profesores guía y a la cliente cuando den su autorización.

## 9. Transversal

- [ ] ✅ Solo fuentes Inter y Plus Jakarta Sans, alojadas en el proyecto (sin CDN de Google).
- [ ] ✅ Si algo falla al dibujar una pantalla, la app muestra un mensaje en vez de quedar en blanco (`ErrorBoundary`).
- [ ] ✅ Sin naranjo en ninguna parte.
- [ ] 🟡 El rojo (`perf-fail`) debería usarse solo para la nota reprobatoria, pero también aparece en: el mensaje de error de la carga de archivos (`Dropzone`), la pantalla de error (`ErrorBoundary`), el botón de peligro (`Button`), los datos sensibles detectados (`SensitiveDataPreview`) y "Sin calificar" al validar.
- [ ] 👁️ Se ve bien desde 360 px, sin desplazamiento horizontal (RNF-03).
- [ ] 👁️ Toda acción con red o IA muestra estado de carga, error y vacío.
- [ ] ✅ `npm run lint` sin errores y `npm test` con 38 suites y 329 pruebas que pasan (08-12-2026, rama `feature/hu-02-ia-groq`).

---

## 10. Conexiones entre frontend y backend

Todas las rutas que llama el frontend existen en la API y están protegidas por rol.

| Pantalla | Servicio del frontend | Rutas de la API | Estado |
|---|---|---|---|
| Login y sesión | `authService` | `/auth/token/`, `/auth/yo/` (GET y PATCH para el nombre), `/auth/salir/` | ✅ |
| Contraseñas por correo | `passwordService` | `/auth/crear-contrasena/`, `/auth/recuperar/`, `/auth/cambiar-contrasena/` | ✅ |
| Whitelist | `whitelistService` | `/usuarios/` (GET, POST, PATCH, DELETE), `/usuarios/<id>/invitar/` | ✅ |
| Marco teórico | `theoryQuizService` | `/preguntas/`, `/intentos-cuestionario/`, `/intentos-cuestionario/rendir/` | ✅ |
| Talleres del estudiante | `criticalIncidentService` | `/talleres/`, `/talleres/<id>/revisar-datos/`, `/reflexiones/`, `/reflexiones/<id>/pedir-impulso/`, `/retroalimentaciones/`, `/evaluaciones/` | ✅ |
| Revisión docente | `reflectionService` | `/estudiantes/`, `/reflexiones/`, `/retroalimentaciones/`, `/evaluaciones/` | ✅ |
| Plazos e intentos | `workPacingService` | `/talleres/` (GET, PATCH) | 🟡 talleres sí; marco teórico local |
| Panel docente | `teacherDashboardService` | `/estudiantes/`, `/reflexiones/`, `/evaluaciones/`, `/intentos-cuestionario/`, `/talleres/` | ✅ |
| Innovaciones | `innovationService` | `/innovaciones/?publicada=true` | 🟡 solo casos de ejemplo |

**Base de datos:** 9 modelos (`UsuarioAutorizado`, `Taller`, `PreguntaTeorica`, `Alternativa`, `IntentoCuestionario`, `Reflexion`, `Retroalimentacion`, `Evaluacion`, `Innovacion` con `PasoInnovacion`). Los datos iniciales (`fixtures/`) traen los 4 talleres, las 30 preguntas y 5 innovaciones de ejemplo.

## 11. Lo que el backend todavía no integra

| # | Qué falta | Dónde está hoy | Tarea |
|---|---|---|---|
| 1 | Publicar en innovaciones los trabajos del Taller 4 con 6,5 o más | No existe; `Innovacion` no tiene taller, nota ni trabajo de origen | B-9 |
| 2 | Plazo e intentos del marco teórico | `localStorage` del docente | — |
| 3 | Aplicar las fechas límite (cierre, nota 1,0, abrir el siguiente) | La fecha se guarda en `Taller.fecha_limite`, pero nada la revisa | GAP-05 |
| 4 | Desbloquear el cuestionario desde la app | Solo un superusuario, borrando intentos en `/admin/` | D-02 |
| 5 | Estructura configurable de talleres (HU-09) | Pantalla oculta; los formularios son fijos según la profesora | B-9 |
| 6 | Paso en que va el borrador | `localStorage` del estudiante (los textos sí van a la API) | — |
| 7 | Borrador de la revisión del docente antes de guardarla | `localStorage` del docente | — |
| 8 | Textos de los 4 niveles de cada criterio de la rúbrica | `rubricas.py` tiene una sola descripción por criterio; la IA inventa la frontera entre niveles (necesita los textos de la profesora, sección 13) | — |
| 9 | Evaluación estable y calibrada de la IA | Mejoras propuestas al backend: los niveles por criterio, no reevaluar los criterios cuyas respuestas no cambiaron, ubicar cada pista en la pregunta de su criterio, justificar antes de elegir el nivel y medir la variación con un conjunto fijo | — |
| 10 | Quién validó cada nota e historial de notas | `Evaluacion` y `Retroalimentacion` no guardan al docente | — |
| 11 | Datos del curso (asignatura, profesor guía) | No existen | — |

## 12. Issues abiertos en GitHub

| Issue | Qué pide | Estado real | Qué hacer |
|---|---|---|---|
| `reflexIA#43` · F-4 | Plazos y talleres contra `/talleres/` | Hecho en el PR #76 (02-12): `GET` y `PATCH /talleres/` con los campos en español | Cerrarlo y marcar F-4 ✅ en el tablero |
| `reflexIA_BackEnd#21` · B-5 | Datos iniciales | Talleres, preguntas e innovaciones cargados, también en producción | Falta solo la whitelist real; cerrarlo cuando se carguen los correos |
| `reflexIA_BackEnd#28` · B-9 | Estructura de talleres, envíos e innovaciones | Sin responsable | **Necesario** para la regla Taller 4 con 6,5. La estructura configurable (HU-09) puede quedar fuera, porque los formularios son fijos |
| `reflexIA_BackEnd#18` · D | Decisiones del equipo | D-6 resuelto (30-11); el desbloqueo ya está decidido (lo hace el administrador) | Anotar las decisiones y cerrar lo resuelto |
| `reflexIA_BackEnd#34` · X | Cierre de la EVA3 | Faltan X-4, X-7, X-8 y los flujos completos de X-1 | Sirve como lista para la entrega final |

## 13. Preguntas para la profesora

1. ¿Las fechas límite deben bloquear la entrega de un taller? Si es así, ¿se pone la nota mínima y se desbloquea el taller siguiente?
2. ¿La publicación de una innovación (Taller 4 con nota 6,5 o más) será automática o la hace el profesor guía? ¿Debe tener el consentimiento del estudiante para difundir su trabajo?
3. ¿Cómo se calcula la nota del cuestionario del marco teórico? Hoy: 60 % de exigencia para el 4,0, con tope 7,0, 5,0 y 4,0 según el bloque de intentos.
4. Las tablas de puntaje a nota de los talleres 1 a 3 vienen como imagen en sus documentos y usan la escala del 60 % (24, 40 y 28 puntos). El Taller 4 (14 indicadores, 56 puntos) no trae tabla: ¿usa la misma escala? Además, las tablas parten en 0 puntos, pero cada indicador vale como mínimo 1: con todo en "Inicial" la nota no es 1,0 (en el Taller 1 es 2,3). ¿Así está bien?
5. Taller 3, criterios 4 y 5 (organización y claridad visual del mapa conceptual): la plataforma recibe el mapa escrito, no una imagen. Por ahora la IA evalúa los dos sobre el texto. ¿Le parece, o "claridad visual" lo evalúa solo el profesor guía?
6. ¿La evaluación final del proceso es el DIPT del Taller 4, o espera una entrega aparte?
7. ¿Mantener el filtro por categoría en innovaciones o quitarlo?
8. Datos sensibles: hoy las edades se permiten como contexto (`AI_GUIDELINES.md` §8), así que "él tiene 10 años" no se marca. ¿La edad exacta de un estudiante en particular se debe anonimizar (por ejemplo, "un niño de entre 9 y 11 años"), o se deja como contexto? Los cursos ("5° básico", "5° B") quedan como contexto.
9. Rúbricas: ¿nos puede entregar la descripción de cada nivel (Inicial, Básico, Competente, Destacado) de cada criterio de los cuatro instrumentos de evaluación? Sin ellas la IA decide sola dónde termina cada nivel y sus evaluaciones varían.
10. ¿Puede comparar algunas evaluaciones de la IA con las suyas, para saber si los niveles que propone se acercan a su criterio?

## 14. Documentación por corregir (al final)

- La especificación (RN-18, glosario, visión, casos de uso) y `AI_GUIDELINES.md` dicen que las innovaciones son con nota **6,0**; lo acordado es **Taller 4 con 6,5**.
- `AI_GUIDELINES.md` todavía describe la rueda 360° y una evaluación final aparte; las dos se descartaron.
- Dejar escrito que **todos los profesores guía ven a todos los estudiantes** (por diseño) y que **el desbloqueo del cuestionario lo hace el administrador**.
- `docs/especificacion/06-decisiones-brechas-pendientes.md` mantiene como brechas cosas que ya existen (GAP-03 eliminar usuarios) o cambiaron (GAP-06 y GAP-07), y deja PEND-05 abierto.
- `HU02_GUIA.md` y `HU03_GUIA.md` todavía mencionan Firestore.
- `PANEL_DOCENTE_GUIA.md` dice que el panel usa plazos fijos; desde F-4 los lee de la API.
- `HU02_GUIA.md` dice que el taller siguiente se abre con 7,0; desde el 30-11 es con 4,0. Su sección "Intentos configurables" dice que el máximo es fijo; hoy viene de `/talleres/`.
- `docs/especificacion/03-actores-y-permisos.md`, `06-decisiones-brechas-pendientes.md` (GAP-07) y `docs/tecnica/gobernanza_pedagogica_evaluacion.md` todavía describen OpenRouter y el simulador `impulseGenerator`, que se borró.
- Los títulos de los talleres se ven repetidos ("tema: tema") porque el backend cambió `Taller.titulo` por el tema completo (`fb2a71e`); falta ajustar `buildWorkshops` en el frontend.
- En el tablero del backend, F-4 sigue ⏳.
