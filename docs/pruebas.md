# Pruebas del frontend

Catálogo de las pruebas automáticas de ReflexIA (frontend) y cómo correrlas. Las pruebas del backend están en `docs/pruebas.md` de [reflexIA_BackEnd](https://github.com/jimm-96/reflexIA_BackEnd).

Herramienta: **Jest + React Testing Library**, con `jsdom` para simular el navegador. Ninguna prueba necesita el backend encendido: `fetch` se reemplaza por una función simulada.

**Cada responsable agrega aquí sus pruebas** en el mismo PR que las crea: una fila en la tabla del catálogo y, si hace falta, una nota en "Cómo escribir una prueba".

---

## Cómo correrlas

Antes, una sola vez: `npm install`.

| Qué | Comando |
|---|---|
| Todas | `npm test` |
| Un archivo | `npx jest src/services/apiClient.test.ts` |
| Una carpeta | `npx jest src/views/admin-whitelist` |
| Por nombre (una prueba o un `describe`) | `npx jest -t "sesión vencida"` |
| Volver a correr al guardar | `npx jest --watch` |
| Con el detalle de cada prueba | `npx jest --verbose` |

Junto con las pruebas, revisen los tipos y la compilación:

```bash
npm run lint    # tsc --noEmit: las pruebas también deben compilar
npm run build   # la misma compilación que usa Vercel
```

Al cierre de este documento: **264 pruebas en 31 archivos**, todas pasan, sin errores de tipos.

---

## Catálogo

### Sesión e inicio de sesión (HU-08)

| Archivo | Qué prueba | Pruebas | Tarea |
|---|---|---|---|
| `src/services/apiClient.test.ts` | La dirección sale solo de `VITE_API_URL` y, si falta, el error explica cómo configurarla sin intentar conectarse. Arma la petición: URL, `Accept`, token en `Authorization`, sin token al iniciar sesión, token explícito al cerrar sesión y cuerpo JSON. Interpreta la respuesta: JSON, `204` sin cuerpo, formato `{error, mensaje, campos}` → `ApiError`, mensaje general y `sin_conexion`. Un `401` cierra la sesión, indica si venció, y no cierra una sesión nueva por una respuesta atrasada. | 16 | F-1, F-2 |
| `src/services/authService.test.ts` | `signInUser`: guarda el token y devuelve el usuario (con su `id`) y el rol, rechaza correos que no son `@ucen.cl` sin llamar a la API, muestra los intentos que quedan, la cuenta bloqueada (`429`), un correo fuera de la whitelist o sin rol (no deja token) y el servidor caído. `restoreSession`: sin token no consulta, con token vencido cierra la sesión y sin conexión conserva el token. `updateUserName`: envía el nombre recortado con `PATCH /auth/yo/` y actualiza la sesión, rechaza un nombre vacío sin llamar a la API, muestra el motivo del servidor y sin conexión da `unavailable`. | 14 | HU-08, F-2 |
| `src/services/workshopStructureService.test.ts` | El estudiante recibe la plantilla por defecto del taller, un taller inexistente se rechaza y guardar avisa que todavía no se puede. | 3 | HU-09, F-6 |
| `src/context/AuthContext.test.tsx` | `AuthProvider` real: si la sesión vence en la revisión periódica, la cierra y deja el aviso para el login; si revocan el acceso (`403`), la cierra sin ese aviso; un corte de conexión no la cierra. | 3 | F-2 |
| `src/views/auth/LoginView.test.tsx` | Muestra el formulario. Avisa mientras se escribe un correo que no es `@ucen.cl` y, al enviarlo, no intenta entrar. Cada rol llega a su panel. Mensajes de credenciales incorrectas (sin revelar si el correo existe), intentos restantes, cuenta bloqueada y servidor caído. Con sesión abierta redirige. Avisa que la sesión venció y, al volver a entrar, regresa a la página anterior solo si es de su panel. El botón del ojo muestra y oculta la contraseña, y enlaza a recuperarla. | 17 | P-2, F-2 |
| `src/services/passwordService.test.ts` | Contraseñas por correo. Crear: envía `uid`, `token` y la contraseña sin recortar y sin token de sesión; un enlace incompleto se rechaza sin llamar a la API; `enlace_invalido` da `invalid-link`, y una contraseña rechazada trae cada motivo de `campos.password`. Recuperar: envía el correo normalizado y devuelve el mensaje del servidor, rechaza otros dominios sin llamar a la API y un `429` da `too-many-requests` con los minutos de espera. Cambiar: guarda el token nuevo; con la contraseña actual incorrecta conserva el token, y los motivos de `campos.password_nueva`. | 12 | HU-08 |
| `src/views/auth/CreatePasswordView.test.tsx` | Página `/crear-contrasena`: muestra las reglas de la contraseña junto al campo; guarda con el `uid` y el `token` de la dirección y ofrece iniciar sesión; avisa si las contraseñas no coinciden sin llamar a la API; lista cada motivo del servidor; con un enlace vencido, o sin token, ofrece pedir uno nuevo; el botón del ojo muestra la contraseña. | 7 | HU-08 |
| `src/views/auth/RecoverPasswordView.test.tsx` | Página `/recuperar-contrasena`: pide el enlace y muestra el mensaje del servidor; con demasiados pedidos muestra cuánto esperar y conserva el correo escrito; enlaza de vuelta al inicio de sesión. | 3 | HU-08 |
| `src/views/auth/AccountView.test.tsx` | Página "Mi cuenta" (`mi-cuenta`) de cada panel. Nombre: divide el guardado en "Nombre" y "Apellido", muestra el correo, no deja guardar sin cambios, y al corregir el apellido guarda la línea completa y avisa "Nombre guardado.". Contraseña: la cambia, muestra el mensaje y vacía los campos; al volver a escribir quita el aviso; con la contraseña actual incorrecta muestra el error, marca el campo y conserva lo escrito; si la nueva no coincide, avisa sin llamar a la API. | 6 | HU-08 |
| `src/hooks/useNameForm.test.tsx` | `joinFullName` une nombre y apellido en una línea con un solo espacio; `splitFullName` divide en la primera palabra y el resto, y al unir se obtiene lo mismo. El hook guarda ambos como una línea con `updateName`, exige nombre y apellido sin llamar a la API (marcando el campo), muestra el motivo del servidor y un mensaje general ante un error inesperado; `reset` lo limpia. | 6 | HU-08 |
| `src/components/WelcomeNameModal.test.tsx` | No aparece si la persona ya tiene nombre. Sin nombre aparece y no se puede cerrar (sin botón X ni Escape); al guardar nombre y apellido los une en una línea y se cierra solo; sin apellido lo pide y marca el campo; si el servidor rechaza el nombre, muestra el motivo y sigue abierto. | 5 | HU-08 |
| `src/views/auth/hooks/useCreatePassword.test.ts` | Guarda la contraseña y deja el mensaje del servidor. Sin `uid` o `token` el enlace es inválido desde el inicio. Revisa en el navegador una contraseña vacía o que no coincide. Un enlace vencido marca `isLinkInvalid` y no deja reenviarlo; una contraseña rechazada muestra los motivos y se puede corregir. | 5 | HU-08 |
| `src/views/auth/hooks/useRecoverPassword.test.ts` | Muestra el mensaje del servidor tras pedir el enlace; con demasiados pedidos, el error con los minutos de espera. | 2 | HU-08 |
| `src/views/auth/hooks/useChangePassword.test.ts` | Cambia la contraseña y deja el mensaje del servidor. Revisa en el navegador la contraseña actual vacía y la confirmación. Una contraseña actual incorrecta queda como error y `reset` lo limpia. | 3 | HU-08 |

### Talleres y revisión docente (HU-02, HU-03)

| Archivo | Qué prueba | Pruebas | Tarea |
|---|---|---|---|
| `src/views/critical-incidents/components/IncidentWizard.test.tsx` | Sobre la pantalla del taller: guardar un borrador no cambia el contador de intentos; pedir un impulso sí lo baja, con una sola llamada a `pedir-impulso/`, y la pista aparece bajo su pregunta. Si el servidor rechaza el impulso, se ve su mensaje y el contador no cambia. El Taller 2, sin campos del relato, también tiene "El Impulso". Detección de datos sensibles: si las reglas locales encuentran algo no llama al backend; si no, envía a `revisar-datos` las respuestas en pantalla con las claves de la API, sin guardarlas; marca el nombre suelto que encontró la IA mostrando solo esa pregunta, y no deja pedir el impulso; con `solo_reglas` muestra el aviso y deja confirmar. | 8 | P-4, HU-05 |
| `src/services/criticalIncidentService.test.ts` | Borradores contra `/reflexiones/`: crea y modifica sin enviar intentos ni estado, descarta sin eliminar y marca el taller en curso. Respuestas de cada taller: se envían y recuperan, se conservan en el navegador si el servidor no las guarda, y el trabajo no se envía incompleto. Lee de `/talleres/` los plazos e intentos vigentes sin confundirlos con los valores por defecto. Nota y desbloqueo: el taller siguiente se abre con 4,0 o más (no con 3,9) y el estudiante recibe lo que validó el docente. Impulsos: guarda los textos y las respuestas (o crea la reflexión) y después hace una sola llamada a `pedir-impulso/` con la confirmación de anonimización; cada rechazo del servidor (`validacion`, `datos_sensibles`, 429 y 503) llega con su mensaje tal cual; no lo pide sin intentos ni con alguna pregunta del taller (también las `guiding-N`, en los talleres 1 y 2) bajo 50 caracteres, y arma el historial. Las pistas sobre preguntas `guiding-N` quedan en su pregunta con su criterio, y una pregunta desconocida se descarta. Datos sensibles (`reviewSensitiveData`): envía solo las preguntas del taller con las claves de la API y traduce los hallazgos; con `solo_reglas` entrega el aviso del servidor; sobre 15.000 caracteres no llama y avisa del largo; con 429 o 400 avisa con el mensaje del servidor y con 500 o sin conexión con uno general, sin bloquear. Títulos: siempre "Taller N", con el tema tomado del `titulo` de la API (o el del documento si llega vacío). | 38 | F-4, F-6, B-10, F-7, DEC-18 |
| `src/views/critical-incidents/hooks/useSensitiveDataDetector.test.tsx` | Reglas locales primero: si encuentran algo no llama al backend. Si no, pide la revisión con IA y marca su hallazgo en el texto completo; en los dos casos entrega solo las preguntas con datos, con la posición dentro de su respuesta; sin hallazgos se puede confirmar; si la IA no revisó, muestra el aviso y deja confirmar; limpiar borra el aviso. | 5 | HU-05 |
| `src/utils/sensitiveSections.test.ts` | Une las respuestas en un solo texto ("Título:\nrespuesta") y lleva cada hallazgo del backend, que viene por pregunta, a su posición en él; si la posición no coincide busca el fragmento, descarta lo que no aparece y no deja hallazgos superpuestos. Entrega solo las preguntas con datos, con las posiciones dentro de su respuesta. | 7 | HU-05 |
| `src/views/critical-incidents/hooks/useImpulse.test.tsx` | "El Impulso" exige 50 caracteres en todas las preguntas del taller: con las 10 del Taller 2 desarrolladas se puede pedir; una `guiding-N` corta lo impide y se nombra en el motivo; con las preguntas del asistente usa sus títulos. Si un pedido falla, el impulso visible queda marcado como el anterior hasta que se elige un intento o sale uno nuevo; sin impulsos previos no se marca ninguno. | 7 | HU-02 |
| `src/services/workPacingService.test.ts` | Lee de `/talleres/`, guarda con `PATCH`, revierte cambios anteriores si una actualización posterior falla y restablece los cuatro talleres. También conserva aparte el ajuste local del marco teórico y rechaza valores inválidos antes de llamar a la API. | 5 | F-4 |
| `src/services/reflectionService.test.ts` | Revisión docente: muestra solo lo enviado, rotula cada respuesta con su pregunta y permite revisar sin impulso. Guardar no publica nada; validar guarda primero la nota y después el comentario, corrige una nota existente y no queda validada si la nota falla. Pistas sobre preguntas `guiding-N`: se leen con su criterio (de la IA y de la revisión guardada) y al guardar se envían con su pregunta y su criterio, aunque el docente edite el texto. Rúbrica de la IA: lee el nivel de cada criterio, el puntaje, la nota sugerida y el modelo; una retroalimentación antigua (`cumplido`, `puntos`) se lee sin desglose y sin romper. | 17 | F-7 |
| `src/services/teacherDashboardService.test.ts` | Panel docente: muestra a todos los estudiantes, marca "Por revisar" lo enviado sin nota, no cuenta borradores, traduce la nota a desempeño y lee el marco teórico de los intentos del cuestionario. | 7 | F-8 |
| `src/utils/apiSteps.test.ts` | Traduce cada pregunta entre la API y el frontend: los campos del relato cambian de nombre (`descripcion` ↔ `description`) y las `guiding-N` no; un nombre desconocido da `null`. | 10 | HU-02 |
| `src/utils/hintGroups.test.ts` | Agrupa las pistas por pregunta en el orden del formulario, omite las preguntas sin pistas y deja al final, en "Otras orientaciones", las de preguntas que el formulario no tiene. | 3 | HU-02 |
| `src/views/critical-incidents/data/workshopForms.test.ts` | `getStepTitle` titula cada pregunta como la hace el taller, también las `guiding-N`; un campo del relato que el taller no pregunta lleva el título genérico. | 5 | HU-02 |
| `src/views/reflections/components/AIPreviewBox.test.tsx` | Revisión docente: una pista `guiding-N` aparece bajo su pregunta del taller, y una sobre una pregunta que el taller no tiene, en "Otras orientaciones". Rúbrica nueva: muestra el puntaje, la nota sugerida y que la nota oficial la pone el docente; al abrirla, el nivel con su nombre y la justificación de cada criterio; cada pista lleva el nombre de su criterio. Formato antiguo: la nota sin desglose, sin puntaje ni criterios. | 6 | HU-02 |
| `src/views/reflections/components/FeedbackEditor.test.tsx` | Cada orientación editable lleva el título de su pregunta (también `guiding-N`) y el nombre de su criterio; sin criterio o sin rúbrica no aparece esa línea. | 2 | HU-02 |

### Whitelist (HU-01)

| Archivo | Qué prueba | Pruebas | Tarea |
|---|---|---|---|
| `src/services/whitelistService.test.ts` | Contra `/usuarios/`: traduce los campos del backend (`correo` → `email`…), ordena por fecha real aunque cambie la zona horaria y rechaza registros mal formados. Autorizar: crea el correo normalizado, rechaza otros dominios sin llamar a la API, avisa si ya está activo y reactiva si estaba revocado. Carga masiva: crea, reactiva y omite inválidos, repetidos y activos; lanza el error si una petición falla. Revocar y restablecer (`PATCH`), eliminar (`DELETE`), y un `404` se convierte en `not-found`. Invitación por correo: lee `cuenta_activada` (null si el backend no lo envía) y el resultado de `invitacion` al autorizar, restablecer y cargar masivamente (cuenta las que no salieron); reenviar hace `POST /usuarios/<id>/invitar/`, deja pasar el `409` con su mensaje y un `404` da `not-found`. | 23 | F-3 |
| `src/views/admin-whitelist/hooks/useWhitelist.test.tsx` | Eliminar definitivamente quita el correo de la lista; el administrador no puede eliminar su propia cuenta. Invitación: avisa si salió; si no salió, el correo queda autorizado y el aviso lo dice (también al restablecer y en la carga masiva, con cuántas fallaron). Reenviar muestra el mensaje del servidor y, si la cuenta ya creó su contraseña, quita la invitación pendiente. Cuenta las invitaciones pendientes solo entre los activos y marca la fila con la acción en curso (`resend`) mientras se reenvía. Espera tras una invitación: después de reenviar queda en espera un minuto (con reloj simulado) y otro reenvío se ignora; un doble clic envía un solo correo; si el correo no salió (`503`) no hay espera; la invitación automática al autorizar también deja la espera. | 14 | F-3 (CAM-24) |
| `src/views/admin-whitelist/components/ActionNotice.test.tsx` | Toast fijo en `<body>`: el éxito se anuncia como `status` y se oculta solo a los 6 segundos (reloj simulado); con el cursor encima no se oculta y al salir vuelve a contar; un error se anuncia como `alert` y queda hasta cerrarlo con la X. | 4 | F-3 |
| `src/views/admin-whitelist/components/WhitelistTable.test.tsx` | "Invitación pendiente" solo en los correos activos sin contraseña (ni en revocados ni si el servidor no lo informa). El botón "Reenviar invitación" aparece solo en esas filas y la reenvía; mientras se reenvía, los demás botones de la fila se desactivan. Con la invitación recién enviada, el botón dice "Invitación enviada" y está desactivado. | 5 | F-3 |
| `src/views/admin-whitelist/components/DeleteAccessModal.test.tsx` | La confirmación advierte que no se puede deshacer y qué se borra. El botón queda desactivado hasta escribir el correo exacto (acepta mayúsculas y espacios). Cancelar no elimina. | 4 | F-3 (CAM-24) |

### Marco teórico (HU-04)

| Archivo | Qué prueba | Pruebas | Tarea |
|---|---|---|---|
| `src/utils/theoryQuizGrading.test.ts` | Reglas del cuestionario (DEC-15): tope de nota por bloque de intentos (7,0 / 5,0 / 4,0), escala de 1,0 a 7,0 con exigencia del 60 %, nota con tope, aprobación con 8 de 10, intentos restantes y bloqueo al agotar los 9. | 32 | CU-08 |
| `src/utils/formatGrade.test.ts` | Las notas se muestran con un decimal y coma (por ejemplo, `6,3`). | 5 | CU-08 |
| `src/services/theoryQuizService.test.ts` | Con `fetch` simulado: elige 10 preguntas distintas de `/preguntas/`, revuelve sus alternativas y nunca recibe la respuesta correcta; falla si hay menos de 10. Envía a `/intentos-cuestionario/rendir/` solo las respuestas (una sin responder va como `null`) y usa la nota del servidor. Convierte los rechazos "Ya aprobaste" y "Usaste los 9 intentos" en `TheoryQuizSubmitError`. Ordena el historial y calcula la aprobación (sin intentos, aprobado y bloqueado). | 13 | F-5 |
| `src/views/theory-verification/TheoryQuizView.test.tsx` | Con `fetch` simulado, recorre la pantalla como un estudiante: sin intentos muestra las instrucciones y el intento 1 de 9; al rendir muestra la nota que calculó el servidor y cuántas respuestas fueron correctas e incorrectas, sin decir cuáles, y envía solo las respuestas. Si ya aprobó abre en el resultado con el acceso a los talleres; con 9 intentos sin aprobar muestra el bloqueo; sin conexión muestra el error. | 5 | P-3 |

### Biblioteca de innovaciones (HU-07)

| Archivo | Qué prueba | Pruebas | Tarea |
|---|---|---|---|
| `src/views/innovations/InnovationsView.test.tsx` | Con `fetch` simulado: muestra los casos publicados que devuelve la API, filtra por categoría, abre el detalle con los pasos en orden, avisa si no hay casos y permite reintentar si la API falla. | 5 | P-5 |

### Pendientes

No quedan pruebas pendientes. Las nuevas se agregan en la sección que corresponde, actualizando el total.

---

## Configuración

| Archivo | Para qué |
|---|---|
| `jest.config.cjs` | `jsdom`, `ts-jest` (TypeScript y JSX) y los reemplazos de módulos. Es `.cjs` porque `package.json` declara `"type": "module"`. |
| `src/setupTests.ts` | Carga los comparadores de `@testing-library/jest-dom` (`toBeInTheDocument`, `toBeDisabled`…). |
| `src/config/env.ts` | Único archivo que lee `import.meta.env`. Jest no entiende esa sintaxis de Vite. |
| `src/config/env.jest.ts` | Reemplaza a `env.ts` en las pruebas y lee `process.env`. |

`ts-jest` no revisa tipos, para ser más rápido; los revisa `npm run lint`.

---

## Cómo escribir una prueba

- **Ubicación y nombre:** junto al archivo que prueba, con el mismo nombre y `.test.ts` (o `.test.tsx` si tiene JSX).
- **Imports:** `describe`, `it`, `expect` y `jest` se importan desde `@jest/globals`.
- **Nombres en español** que digan qué se espera: `it('con la cuenta bloqueada dice cuánto falta', …)`.
- **Variables de entorno:** nunca usen `import.meta.env` fuera de `src/config/env.ts`. En la prueba, definan la variable en `process.env`:
  ```ts
  process.env.VITE_API_URL = 'http://api.test/api';
  ```
- **API simulada:** `jsdom` no trae `fetch`. Reemplácenlo y programen cada respuesta (ver `apiClient.test.ts` o `whitelistService.test.ts`):
  ```ts
  const fetchMock = jest.fn<(...args: any[]) => Promise<unknown>>();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => [] });
  ```
- **Reemplazar un módulo:** `jest.mock('./ruta', () => ({ … }))`. Jest lo mueve al inicio del archivo, antes de los `import`, así que dentro solo puede usar variables cuyo nombre empiece con `mock` (ver `useWhitelist.test.tsx`).
- **Pantallas con sesión:** envuelvan el componente en `AuthContext.Provider` con un valor simulado, y en `MemoryRouter` si navega (ver `LoginView.test.tsx`). Para el `AuthProvider` real, ver `AuthContext.test.tsx`.
- **Interacción:** usen `userEvent` (escribe y hace clic como una persona) y busquen por lo que ve el usuario: `getByRole`, `getByLabelText`, `findByText`.
- **`MemoryRouter`:** pásenle `future={{ v7_startTransition: true, v7_relativeSplatPath: true }}` para evitar los avisos de React Router v7 en la salida.
- **Lo que `jsdom` no trae:** `fetch` y `structuredClone`. Para copiar datos, usen `JSON.parse(JSON.stringify(valor))`.
- **Limpieza:** cada prueba parte de cero. Reinicien los mocks y el almacenamiento en `beforeEach` (`fetchMock.mockReset()`, `localStorage.clear()`, `clearSession()`).
