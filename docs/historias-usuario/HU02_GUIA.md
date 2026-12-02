# Guía de desarrollo — HU-02: Retroalimentación asistida por IA y su revisión por el profesor guía

## Conexión con la API (F-7, 30-11-2026)

Reemplaza lo que más abajo dice sobre reflexiones de ejemplo, Firestore y
`localStorage` en la revisión docente. Firebase se quitó del proyecto: las
secciones antiguas quedan solo como registro.

| Dato | Dónde queda |
|---|---|
| Trabajos enviados y estudiantes | `GET /reflexiones/` y `GET /estudiantes/` |
| Impulsos, orientaciones editadas y observaciones de la nota | `/retroalimentaciones/` |
| Nota oficial | `/evaluaciones/` (el resultado lo calcula el servidor) |
| Comentario y nota sin validar | `localStorage` del docente |

- Los borradores del estudiante no aparecen. Cada respuesta se muestra bajo la
  pregunta de su taller.
- Un trabajo sin impulsos (talleres 2 a 4) se revisa y califica igual.
- **Guardar** no muestra nada al estudiante; **validar** guarda la nota y publica
  el comentario, las orientaciones y las observaciones de la nota (no son
  privadas). La nota sugerida por la IA y la rúbrica nunca se le muestran.
- El estudiante ve su nota, el comentario, las orientaciones y las observaciones
  arriba del taller.
- El taller siguiente se abre **solo con 7,0** (DEC-12). Con menos nota puede
  mejorar el trabajo y volver a enviarlo; con 7,0 queda en solo lectura.
- No existe todavía una forma de habilitar a mano a quien no llega a 7,0, y el
  docente no recibe aviso cuando un trabajo ya calificado se vuelve a enviar.

## Descripción general

Este módulo implementa **RF-02**: la IA entrega al estudiante observaciones formativas ("impulsos") sobre su incidente crítico, y el **profesor guía** las revisa, las edita y las valida desde su panel.

> **Historia de usuario.** Como Profesor guía, quiero revisar, ajustar y validar la retroalimentación que la IA propone sobre las reflexiones de mis estudiantes, para asegurar que las orientaciones sean pertinentes antes de entregarlas.
> Como estudiante, quiero recibir orientaciones sobre qué elementos faltan en mi relato, sin que la IA lo escriba por mí, para mejorarlo con mis propias palabras.

La HU tiene **dos caras**, que se conectan por el mismo tipo de dato (`AIFeedback`):

| Cara | Rol | Dónde | Qué hace |
|---|---|---|---|
| **El Impulso** | Estudiante | `/estudiante/talleres/:workshopId` | Pide un impulso a la IA desde el asistente; cada solicitud descuenta 1 intento. |
| **Revisión de reflexiones** | Profesor guía | `/docente/reflexiones` | Ve la propuesta de la IA **antes** de actuar; puede editarla, guardar y validarla. |

> **Alcance — leer antes de probar.** El impulso formativo usa OpenRouter desde el backend y recuperación de contexto (RAG) sobre síntesis de la fundamentación, el ciclo reflexivo, los cuatro talleres y su bibliografía. Esto **no entrena ni ajusta los pesos** de un modelo: usa esos materiales como contexto al generar cada respuesta. El proveedor requiere `OPENROUTER_API_KEY` en el backend.
>
> - El detector previo usa reglas locales y no envía el borrador a un tercero. Puede pasar por alto identificadores; el estudiante debe revisar el texto y confirmar que lo anonimizó. El backend también rechaza RUT, correos, teléfonos y nombres/establecimientos detectables antes de llamar a OpenRouter.
> - Solo las preguntas orientadoras y el comentario general vienen del modelo. La propuesta de nota y rúbrica que ve el docente sigue siendo una estimación heurística; la calificación oficial la asigna el docente.
> - El backend guarda los impulsos y las reflexiones. El estudiante recibe las orientaciones y el comentario del docente cuando la retroalimentación es validada.

---

> **Conexión con la API.** `requestImpulse` guarda los textos, solicita la generación a `POST /reflexiones/<id>/generar-impulso/` y luego registra el resultado en `POST /reflexiones/<id>/impulsos/`, donde el servidor descuenta el intento. El historial y la revisión docente salen de `GET /retroalimentaciones/`.

## Criterios de aceptación y dónde se cumplen

| Criterio (RF-02, RF-06, RNF-05) | Dónde |
|---|---|
| Los impulsos aparecen en un contenedor destacado junto al editor | `ImpulsePanel` dentro de `IncidentWizard`: fondo suave, borde izquierdo `accent-ia`, ícono y etiqueta "El Impulso" |
| La IA no entrega la solución redactada | El prompt del backend exige preguntas abiertas y el servicio valida formato, pasos y longitud antes de aceptar la respuesta |
| La orientación usa el taller y material pedagógico del proyecto | `reflexIA_App/impulsos_ia.py` recupera síntesis del ciclo reflexivo, fundamentación y taller correspondiente antes de llamar al modelo |
| Respuesta en ≤10 s con indicador de carga | OpenRouter tiene un timeout de 7 s y el panel muestra el estado de carga |
| El profesor puede auditar los impulsos desde su panel | `ReflectionsView`: `AIPreviewBox` muestra la propuesta original y el `FeedbackEditor` la versión editable |
| El profesor ve la propuesta antes de validarla o editarla | El detalle muestra primero el relato y la propuesta de la IA; el editor va debajo |
| Cada solicitud de impulso descuenta 1 intento | `criticalIncidentService.requestImpulse` |
| Guardar un borrador no descuenta intentos | `saveDraft` no se modificó y nunca toca la clave de intentos |
| Contador de intentos restantes visible | `ImpulsePanel` ("Te quedan N de 3 intentos") y `DraftManager` |

---

## Ubicación en el código

```text
src/
├── models/
│   ├── reflection.ts                  # Tipos de la revisión docente (reutiliza AIFeedback de HU-03)
│   └── studentEvaluation.ts           # Nota y resultado de un taller en Firestore
├── services/
│   ├── reflectionService.ts           # Listar, obtener, editar y validar (relatos de ejemplo, nota real)
│   ├── studentEvaluationService.ts    # Lee y guarda las notas en Firestore (`evaluations`)
│   ├── studentProfileService.ts       # Lee los nombres de los estudiantes (`profiles`)
│   └── criticalIncidentService.ts     # Se agregaron requestImpulse y getAttempts (HU-03)
├── utils/
│   ├── impulseGenerator.ts            # Estimación heurística de nota/rúbrica para revisión docente
│   └── formatDateTime.ts              # Fecha y hora legibles
└── views/
    ├── reflections/                   # Cara del PROFESOR
    │   ├── ReflectionsView.tsx        # Vista: junta los dos hooks y los componentes
    │   ├── data/
    │   │   └── reflections.ts         # 8 reflexiones de ejemplo, asignadas a cuentas de prueba
    │   ├── hooks/
    │   │   ├── useReflections.ts      # Lista, filtros, resumen y reflexión elegida
    │   │   └── useReflectionReview.ts # Editar, guardar y validar UNA reflexión
    │   └── components/
    │       ├── ReflectionStatsBar.tsx       # Tarjetas: total y por estado
    │       ├── ReflectionFilterBar.tsx      # Búsqueda y filtros por taller y estado
    │       ├── ReflectionList.tsx           # Lista con estados de carga, error y vacío
    │       ├── ReflectionListItem.tsx       # Una reflexión de la lista
    │       ├── ReviewStatusBadge.tsx        # Pendiente, Editada o Validada (ícono + texto)
    │       ├── ReflectionStoryPanel.tsx     # Relato del estudiante (solo lectura)
    │       ├── AIPreviewBox.tsx             # Propuesta ORIGINAL de la IA (solo lectura)
    │       ├── FeedbackEditor.tsx           # Edición, guardado y botón de validar
    │       ├── ValidateFeedbackModal.tsx    # Confirmación de validación
    │       ├── ReviewNotice.tsx             # Aviso de éxito o error
    │       ├── stepTitle.ts                 # Nombre de cada paso del asistente
    │       ├── studentLabel.ts              # Nombre del estudiante, o su correo si no tiene perfil
    │       └── fieldStyles.ts               # Estilos de los campos
    └── critical-incidents/            # Cara del ESTUDIANTE
        ├── hooks/
        │   └── useImpulse.ts          # Pedir impulso, contador y bloqueos
        └── components/
            ├── ImpulsePanel.tsx       # Panel "El Impulso"
            └── IncidentWizard.tsx     # Se conectó useImpulse e ImpulsePanel (HU-03)
```

Sigue la cadena de capas del proyecto: `models` → `services` → `hooks` → `components` → vista. Las vistas y componentes nunca llaman al servicio directamente: lo hacen a través de los hooks (regla R4).

---

## Cómo funciona

### El generador de impulsos (`utils/impulseGenerator.ts`)

`generateImpulse({ workshopId, attemptNumber, content })` conserva la estimación heurística de nota y rúbrica para revisión docente. Las pistas y el comentario que ve el estudiante se solicitan al backend; el navegador no llama directamente a OpenRouter.

La estimación docente revisa patrones de palabras clave en los pasos. No es una calificación oficial y no genera las orientaciones formativas que ve el estudiante:

| Paso | Elementos que busca |
|---|---|
| Contexto | grupo (cantidad, edades, nivel), infraestructura, conocimientos previos |
| Descripción del hecho | momento, acciones, cómo terminó |
| Actores e influencia | quiénes participaron, influencia, el propio papel |
| Relevancia pedagógica | significado, vínculo con la teoría, qué haría distinto |

Las preguntas orientadoras se generan con el modelo y pueden ser imperfectas; por eso el docente puede editarlas antes de validarlas.

### Cara del estudiante: pedir un impulso

```text
Pedir impulso (botón)
  → useImpulse.requestImpulse
      1. wizard.saveDraft            (guarda el borrador; NO descuenta intentos)
      2. criticalIncidentService.requestImpulse
           - valida: taller no bloqueado, quedan intentos, cada paso ≥ 50 caracteres
           - envía confirmación y pide orientación con material RAG al backend
           - combina las preguntas generadas con la estimación heurística docente
           - registra el resultado y descuenta 1 intento en el backend
      3. el panel muestra las orientaciones y el contador baja
```

Reglas que aplica `useImpulse`:

- El botón se deshabilita y se explica el motivo (`blockedReason`) si: los intentos están agotados, el detector local encontró identificadores, el estudiante no confirmó la revisión o algún paso no llega al mínimo.
- Un pedido **rechazado no descuenta** intentos.
- Los impulsos de intentos anteriores se pueden releer (botones "Intento 1, 2, 3") y sobreviven a recargar la página.

### Cara del profesor: revisar y validar

`ReflectionsView` usa dos hooks:

- **`useReflections`**: carga la lista, aplica los filtros (taller, estado y texto sin distinguir tildes), calcula el resumen y recuerda cuál reflexión está abierta.
- **`useReflectionReview`**: maneja **una** reflexión. Mantiene dos copias de la retroalimentación: la **guardada** y la **que se está editando** (borrador). Comparándolas sabe si hay cambios sin guardar.

Estados de la revisión (`ReviewStatus`):

| Estado | Significado | Cómo se llega |
|---|---|---|
| `pending` (Pendiente) | El profesor aún no la toca; solo existe la propuesta de la IA | Estado inicial |
| `edited` (Editada) | Guardó cambios pero no la validó | "Guardar cambios" |
| `validated` (Validada) | Lista para entregarse al estudiante | "Validar retroalimentación" |

Reglas del panel:

- **Solo se puede validar si no hay cambios sin guardar**: así lo validado es exactamente lo guardado.
- Un impulso o el comentario general **vacíos** impiden guardar.
- Editar una reflexión ya validada la devuelve a "Editada": hay que validarla otra vez.
- "Restaurar propuesta de la IA" vuelve al texto original; "Descartar cambios" vuelve a lo último guardado.
- **La propuesta original de la IA (`aiFeedback`) nunca se modifica.** Sirve para auditar qué sugirió el sistema y qué cambió el profesor.

### Distribución en pantalla

- Desde `xl`: la lista a la izquierda (22 rem) y el detalle a la derecha.
- En pantallas más angostas se muestra una cosa a la vez: al abrir una reflexión aparece su detalle con el botón "Volver a la lista".

---

## Persistencia

**Cloud Firestore** (compartido entre cuentas):

| Colección | Quién la escribe | Contenido |
|---|---|---|
| `evaluations/{correo}` | `studentEvaluationService`, al validar una reflexión | Nota oficial, resultado y fecha, por taller |
| `profiles/{correo}` | Carga manual | Nombre del estudiante (solo lectura desde esta pantalla) |

**`localStorage`** (solo en el navegador de cada cuenta):

| Clave de `localStorage` | Quién la escribe | Contenido |
|---|---|---|
| `reflexia_reflection_reviews:<uid>` | `reflectionService` | Revisiones del profesor, por `reflectionId` |
| `reflexia_incident_attempts:<uid>` | `criticalIncidentService` | Intentos del estudiante con su impulso, por taller |

Las claves de `localStorage` se particionan por el UID de Firebase con `utils/userStorage.ts`. Sin sesión activa, las operaciones que guardan fallan con un mensaje claro en lugar de aparentar que funcionaron.

### Cómo se decide el estado de una reflexión

`resolveReview` (en `reflectionService`) junta la revisión de ejemplo, lo que el docente guardó en su navegador y la nota oficial de Firestore. **Firestore manda sobre la nota:**

- Con nota en `evaluations`, la reflexión figura como **Validada** con esa nota.
- Sin nota en `evaluations`, nunca figura como validada. Si el ejemplo o el navegador la tenían así, queda **Editada**: conserva los cambios y la nota como borrador, y basta validarla para oficializarla.
- Si el docente guardó cambios después de la última nota oficial, está corrigiendo: se muestra **Editada** con su borrador, y la nota oficial anterior sigue vigente hasta que valide de nuevo.

Al validar, primero se escribe la nota en Firestore y solo después se marca la reflexión como validada. Si la escritura falla, la reflexión no queda validada.

---

## Decisiones de diseño

- **Dos hooks en el panel docente**, porque una cosa es la lista y otra la revisión de un caso. La vista los conecta con `updateReflection`.
- **Propuesta original separada de la versión editada**, para poder auditar (RF-02).
- **El estudiante se identifica con nombre y correo, no con un alias.** La anonimización (AI_GUIDELINES §8) aplica a las personas que aparecen dentro del relato, no al estudiante en práctica que lo escribe.
- **Solo la nota validada va a Firestore.** La nota en borrador es local: la calificación oficial es un acto explícito del docente.
- **Relatos de ejemplo en vez de relatos reales**, por el aislamiento del `localStorage` por cuenta. Los relatos son de clases de Educación Física, usan solo roles y ningún nombre, colegio ni curso exacto (AI_GUIDELINES §8). Las imágenes e íconos de la interfaz son neutros.
- **Sin rojo**: los errores y avisos usan ícono y texto, no color. El rojo queda reservado al desempeño (AI_GUIDELINES §4).
- **El estado se indica con ícono y texto**, no solo con color (badges y panel de El Impulso).
- **`requestImpulse` no guarda el borrador**: lo guarda antes el hook. Así cada pieza tiene una sola responsabilidad y se conserva el invariante de HU-03.

---

## Cómo probar

**Profesor** (cuenta con rol `teacher`):

1. `npm run dev`, iniciar sesión y abrir **Reflexiones** en el menú lateral.
2. Comprobar el resumen (Total 8) y que la lista parte con la reflexión más reciente. Cuántas salen pendientes, editadas o validadas depende de las notas que haya en `evaluations`: sin ninguna nota en Firestore son 4 pendientes y 4 editadas.
3. Probar los filtros (taller, estado, búsqueda) y "Limpiar filtros".
4. Abrir la reflexión del taller 1 de `estudiante3@ucen.cl` (se muestra su nombre si tiene perfil): relato, propuesta de la IA (7 orientaciones) y editor.
5. Editar un impulso: aparece "Tienes cambios sin guardar" y "Validar" queda deshabilitado. Vaciar un impulso bloquea "Guardar cambios".
6. Guardar (pasa a **Editada**), validar con la confirmación (pasa a **Validada**) y recargar: el estado se conserva. En Firestore, `evaluations/{correo}` debe tener la nota de ese taller, y `/docente` debe mostrarla.
   - Para cambiar una nota ya validada: modificarla, **Guardar cambios** y volver a **Validar**. Hasta validar, el panel muestra la nota anterior.
   - Las tres cuentas de prueba deben existir en la whitelist con rol `student`. Si al validar aparece "No se pudo guardar la nota", revisar que las reglas estén publicadas y que el documento de `evaluations` no tenga campos mal escritos.
7. Probar "Restaurar propuesta de la IA" y "Descartar cambios".
8. Revisar a 360, 768 y 1280 px.

**Estudiante** (cuenta con rol `student`, marco teórico aprobado o simulado con el interruptor de desarrollo):

1. Abrir el **Taller 1**. Con los pasos vacíos, "Pedir impulso" está deshabilitado y dice por qué.
2. Escribir más de 50 caracteres en cada paso, pulsar **Detectar datos sensibles**, revisar los resultados y marcar la confirmación de anonimización.
3. Pulsar **Pedir impulso**: aparece el estado de carga y, si OpenRouter está configurado, se muestran las orientaciones; el contador baja a 2 de 3.
3. "Guardar borrador" no cambia el contador.
4. Pedir dos veces más: aparecen los botones de intento y, al llegar a 0, el botón se bloquea.
5. Recargar: los intentos siguen ahí.

Verificación de tipos: `npx tsc --noEmit` (no hay tests).

---

## Pendientes y discrepancias

| Tema | Detalle |
|---|---|
| Fine-tuning | No se entrenan pesos de un modelo. La generación usa RAG sobre síntesis breves del material local; para entrenar se necesitarían ejemplos etiquetados, revisión pedagógica y presupuesto de cómputo. |
| Datos compartidos entre cuentas | La nota oficial ya se comparte por Firestore, pero el profesor no ve los envíos reales de los estudiantes y la retroalimentación validada no llega al estudiante. Requiere guardar los envíos en la base de datos. |
| Reflexiones de ejemplo con cuentas de prueba | Las 8 reflexiones están repartidas de forma fija entre tres correos escritos en el código (`TEST_STUDENT_EMAILS`). Se elimina cuando cada envío real traiga el correo de quien lo hizo. |
| Sin historial de notas | `evaluations` guarda solo la nota vigente; al validar de nuevo, la anterior se pierde. |
| Detección de datos sensibles | El detector del asistente (HU-05) es manual y por paso. El bloqueo de "Pedir impulso" solo actúa si ya detectó algo en el paso actual. Una puerta completa (RF-05) necesita análisis automático de los 4 pasos o el backend. |
| Intentos configurables | `requestImpulse` usa el máximo de HU-03 (3). Falta conectarlo a lo que el profesor configura en HU-06. |
| Trazabilidad | No se registra quién auditó o validó cada impulso ni quién puso cada nota (backend). |
| Agregar impulsos | El profesor puede editar y quitar los impulsos de la IA, pero no agregar uno nuevo. |
| Contenido de los relatos | Los relatos de ejemplo son ficticios. Si la profesora guía aclara que AI_GUIDELINES §8 ("sin estética deportiva") restringe también el contenido, es un cambio solo de texto. |
| Componentes duplicados | `fieldStyles` y la tarjeta de resumen (`StatCard`) tienen copias en otras vistas; moverlos a `src/components/` (regla R2) requiere acuerdo del equipo. |
| Mock | `SIMULATED_LATENCY_MS` (`reflectionService`) y `IMPULSE_LATENCY_MS` (`criticalIncidentService`) y las dos claves de `localStorage` desaparecen al conectar el backend. |
