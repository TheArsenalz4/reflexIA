# Checklist del estado de la aplicación

Lista para corroborar, antes de la entrega a la cliente, que ReflexIA hace lo
que se acordó. Cada punto dice cómo está **según el código** del frontend y del
backend al 06-12-2026 (`main` de ambos repositorios). Marcar la casilla cuando
alguien lo pruebe a mano en el sitio publicado.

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
- [ ] ✅ El impulso lo genera el backend con OpenRouter. Da pistas en forma de preguntas, no redacta ni corrige el texto.
- [ ] ✅ Antes de pedir un impulso o enviar, el estudiante revisa los datos sensibles detectados y confirma que anonimizó; el backend vuelve a revisar antes de llamar a la IA.
- [ ] 🟡 La detección de datos sensibles es heurística (patrones de texto): no reconoce todos los nombres.
- [ ] 🟡 El "contexto pedagógico" que recibe la IA son 4 frases fijas, no el material de la profesora, y las de los talleres 2 y 3 no coinciden con sus títulos (dicen "Marco de análisis" y "Reflexión crítica"; los talleres son "Análisis del incidente" y "Confrontación teórica"). La IA tampoco recibe la rúbrica.
- [ ] 🟡 La **nota sugerida** que ve el docente no sigue la rúbrica de la profesora: son 12 criterios propios detectados por patrones de texto. La nota oficial sí la pone el docente.
- [ ] ❌ **GAP-05, cierre de plazos:** la fecha límite se guarda pero nada la revisa. Pasada la fecha, el estudiante puede seguir enviando; no hay nota 1,0 automática ni se abre el taller siguiente. Tampoco se cierra el taller al agotar los intentos.
- [ ] ⚠️ Revisar que Render tenga `OPENROUTER_API_KEY`; sin ella no se generan impulsos.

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
- [ ] ✅ `npm run lint` sin errores y `npm test` con 20 suites y 180 pruebas que pasan (06-12-2026).

---

## 10. Conexiones entre frontend y backend

Todas las rutas que llama el frontend existen en la API y están protegidas por rol.

| Pantalla | Servicio del frontend | Rutas de la API | Estado |
|---|---|---|---|
| Login y sesión | `authService` | `/auth/token/`, `/auth/yo/` (GET y PATCH para el nombre), `/auth/salir/` | ✅ |
| Contraseñas por correo | `passwordService` | `/auth/crear-contrasena/`, `/auth/recuperar/`, `/auth/cambiar-contrasena/` | ✅ |
| Whitelist | `whitelistService` | `/usuarios/` (GET, POST, PATCH, DELETE), `/usuarios/<id>/invitar/` | ✅ |
| Marco teórico | `theoryQuizService` | `/preguntas/`, `/intentos-cuestionario/`, `/intentos-cuestionario/rendir/` | ✅ |
| Talleres del estudiante | `criticalIncidentService` | `/talleres/`, `/reflexiones/`, `/reflexiones/<id>/generar-impulso/`, `/reflexiones/<id>/impulsos/`, `/retroalimentaciones/`, `/evaluaciones/` | ✅ |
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
| 8 | Nota sugerida con la rúbrica de la profesora | Se calcula en el frontend con 12 criterios propios | — |
| 9 | Material de la profesora y rúbrica en el contexto de la IA | 4 frases fijas en `impulsos_ia.py` | — |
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

## 14. Documentación por corregir (al final)

- `CLAUDE.md` dice que los impulsos son una simulación local; hoy los genera el backend con OpenRouter.
- La especificación (RN-18, glosario, visión, casos de uso) y `AI_GUIDELINES.md` dicen que las innovaciones son con nota **6,0**; lo acordado es **Taller 4 con 6,5**.
- `AI_GUIDELINES.md` todavía describe la rueda 360° y una evaluación final aparte; las dos se descartaron.
- Dejar escrito que **todos los profesores guía ven a todos los estudiantes** (por diseño) y que **el desbloqueo del cuestionario lo hace el administrador**.
- `docs/especificacion/06-decisiones-brechas-pendientes.md` mantiene como brechas cosas que ya existen (GAP-03 eliminar usuarios) o cambiaron (GAP-06 y GAP-07), y deja PEND-05 abierto.
- `HU02_GUIA.md` y `HU03_GUIA.md` todavía mencionan Firestore.
- `PANEL_DOCENTE_GUIA.md` dice que el panel usa plazos fijos; desde F-4 los lee de la API.
- El comentario inicial de `criticalIncidentService.ts` dice que los resultados de los talleres son simulados; hoy vienen de `/evaluaciones/`.
- En el tablero del backend, F-4 sigue ⏳.
