# Guía de desarrollo — HU-05: Anonimización y Resguardo de Datos Sensibles

## Descripción general

Este módulo revisa los datos sensibles de las respuestas de un taller (RF-05 / RNF-01) y destaca lo encontrado para que el estudiante lo anonimice. Desde el 08-12-2026 la revisión tiene **dos capas** y corre solo al apretar **"Detectar datos sensibles"**, nunca mientras se escribe:

1. **Reglas locales** en el navegador (`localSensitiveDataService`): RUT, correos, teléfonos y nombres con mayúscula después de una palabra clave ("el estudiante Juan", "Colegio San Andrés"). Si encuentran algo, se muestra y **no se llama al backend**: el estudiante corrige primero.
2. **Revisión con IA en el backend**, si las reglas no encontraron nada: `POST /talleres/<id del taller en la API>/revisar-datos/` con `{"textos": {"<clave>": "<texto>"}}`. Se envían las respuestas en pantalla, **sin guardarlas**, solo de las preguntas del taller (`descripcion`, `actores`, `relevancia` y `guiding-N`). El backend repite sus reglas y, si no encuentran nada, le pregunta a Groq, que atrapa nombres sueltos, en minúscula o poco comunes, y apodos.

La respuesta trae `revision` (`reglas`, `completa` o `solo_reglas`), `hallazgos` (`paso`, `fragmento`, `tipo`, `inicio`, `fin` y `origen`, con las posiciones dentro del texto de **esa pregunta**) y `mensaje`. Los tipos `estudiante`, `docente`, `establecimiento` y `otro` equivalen a `student_name`, `teacher_name`, `school_name` y `other_pii`.

**Lo que ve el estudiante:**

- Solo las **preguntas con datos**, cada una con su título y su respuesta, con los datos resaltados. Las demás respuestas no se muestran.
- Si no hay nada, "No se detectaron datos sensibles." y la casilla "Confirmo que revisé y anonimicé mis respuestas.".
- **Si la IA no revisó, no se bloquea:** se muestra el motivo y se deja confirmar. Pasa con `solo_reglas` (la IA no estaba disponible; se muestra el `mensaje` del servidor), cuando las respuestas suman más de 15.000 caracteres (se avisa sin llamar al backend), con 400 y 429 (el mensaje del servidor) y sin conexión o con un 500 (un texto general).
- Si cambia cualquier respuesta, hay que revisar y confirmar de nuevo: el impulso exige que el texto revisado sea idéntico al de la pantalla.

**Privacidad:**

- La revisión con IA **envía el texto a Groq**. Lo que protege frente a Groq es que las reglas locales filtran antes (si encuentran algo, no se envía nada) y que Groq no guarda lo que recibe (Zero Data Retention activado en la cuenta del equipo).
- El backend guarda por 24 horas lo encontrado en cada respuesta, con la huella del texto como clave: volver a revisar sin cambios no llama a Groq, y si cambia una respuesta, solo esa se envía. Cada vez que se aprieta el botón cuenta para el límite de 20 revisiones por hora.
- **"Pedir impulso"**: el backend vuelve a revisar (reglas e IA) en la misma llamada y responde 400 `datos_sensibles` sin descontar el intento.
- **"Enviar trabajo a revisión"** no tiene revisión en el backend: solo cambia el `estado`. Su único filtro es esta revisión del frontend (reglas locales y, si estaba disponible, la IA).

**Criterio de qué es un dato personal:** lo define el backend (`QUE_ES_UN_DATO_PERSONAL` en `reflexIA_App/datos_sensibles.py`). Se marcan nombres, apellidos y apodos de personas reales del incidente, nombres de establecimientos, RUT, correos, teléfonos y direcciones. No se marcan autores citados, herramientas, roles genéricos, asignaturas, cursos ("5° básico"), ciudades ni edades. Las edades se permiten como contexto (`AI_GUIDELINES.md` §8); si la edad exacta de una persona en particular debe anonimizarse es una pregunta pendiente para la profesora ([checklist, sección 13](../checklist-estado-app.md)).

Criterios de aceptación de RF-05 / RNF-01 y dónde se cumplen:

| Criterio | Dónde |
|---|---|
| Validación previa del texto antes de evaluación | Botón "Detectar datos sensibles" en el asistente |
| Detección de identificadores | `localSensitiveDataService` (reglas) y `criticalIncidentService.reviewSensitiveData` (IA del backend) |
| Bloqueo del procesamiento y solicitud de anonimización | `SensitiveDataPreview` destaca lo encontrado; "Pedir impulso" queda bloqueado hasta revisar y confirmar |

> **Alcance:** el frontend no tiene ninguna clave de IA. La revisión con IA depende de `IA_API_KEY` en el backend; sin ella, el backend responde `solo_reglas` y el estudiante sigue con su confirmación.

**Pruebas:** `useSensitiveDataDetector.test.tsx`, `sensitiveSections.test.ts`, `criticalIncidentService.test.ts` (`reviewSensitiveData`), `IncidentWizard.test.tsx` y `localSensitiveDataService.test.ts` (catálogo en [`docs/pruebas.md`](../pruebas.md)).

### Ubicación en el código

```text
src/
├── models/
│   └── sensitiveData.ts                 # Categorías e interfaces, también las de la revisión del backend
├── services/
│   ├── localSensitiveDataService.ts     # Reglas locales sin llamadas de red
│   └── criticalIncidentService.ts       # reviewSensitiveData: revisión con IA (revisar-datos)
├── utils/
│   └── sensitiveSections.ts             # Une las respuestas y ubica cada hallazgo en su pregunta
└── views/
    └── critical-incidents/
        ├── components/
        │   ├── SensitiveDataPreview.tsx # Solo las preguntas con datos, destacados en rojo
        │   └── IncidentWizard.tsx       # Arma las preguntas a revisar, el botón y la vista previa
        └── hooks/
            └── useSensitiveDataDetector.ts  # Reglas locales y, si no hay nada, el backend
```

---

## Registro de cambios por etapa (histórico; para el comportamiento vigente, ver arriba)

### Etapa 1 — Modelos e interfaces TypeScript

**Archivo creado:** `src/models/sensitiveData.ts`
**Archivo modificado:** `src/models/index.ts`
**Archivo creado:** `.env.example`

Contratos del módulo:

- **Categorías** (`SensitiveCategory`, `SENSITIVE_CATEGORY_LABELS`): cuatro tipos de datos sensibles con etiquetas en español: nombre de alumno, nombre de docente, nombre de establecimiento y otro dato personal.
- **Palabra sensible** (`SensitiveWord`): palabra detectada con posición exacta en el texto original (`startIndex` inclusivo, `endIndex` exclusivo) y categoría. Las posiciones permiten reconstruir el texto con las partes sensibles destacadas sin depender de búsquedas por substring.
- **Resultado** (`SensitiveDataDetection`): texto original analizado, lista de palabras ordenadas por posición, y un flag `hasSensitiveData`.
Los modelos, prompts y claves que antes estaban en el frontend se eliminaron. La generación de "El Impulso" usa la clave de OpenRouter desde el backend; este detector no consume tokens ni necesita red.

### Etapa 2 — Verificación local

`src/services/localSensitiveDataService.ts` aplica expresiones regulares a identificadores habituales (RUT, correo, teléfono, nombres junto a roles y nombres de establecimientos). Conserva índices para destacar el texto original y no lo modifica ni lo transmite. Las reglas son heurísticas, no una garantía de que se detectarán todos los nombres.

### Etapa 3 — Hook de lógica y estado `useSensitiveDataDetector`

**Archivo creado:** `src/views/critical-incidents/hooks/useSensitiveDataDetector.ts`

Hook que encapsula la verificación local y el estado reactivo del detector (R5), separando por completo la lógica de los componentes visuales.

**Interfaz pública expuesta (`UseSensitiveDataDetectorReturn`):**

- **`isAnalyzing`**: booleano que indica si la verificación local está en curso (activa loaders y deshabilita acciones concurrentes).
- **`analysisError`**: mensaje de error legible en español (o `null` si no hay error).
- **`detectedWords`**: lista de palabras sensibles (`SensitiveWord[]`) detectadas y normalizadas.
- **`analyzedText`**: texto original que fue analizado (permite validar la correspondencia con el preview).
- **`hasAnalyzed`**: booleano que indica si ya se completó al menos un análisis en el paso actual.
- **`hasSensitiveData`**: booleano derivado (`detectedWords.length > 0`) para saber rápidamente si existen palabras marcadas.
- **`analyze(text)`**: función asíncrona que ejecuta la verificación local sin hacer peticiones de red.
- **`confirmAnonymization(confirmed)`**: registra la confirmación explícita de que el estudiante revisó el relato; se invalida al cambiar o volver a analizar el texto.
- **`clearResults()`**: función para resetear el estado y cancelar la verificación en curso al cambiar de paso o editar el relato.

**Manejo de concurrencia y carreras:**
- Se utiliza una referencia mutable (`latestRequestRef`) para descartar respuestas tardías o respuestas obsoletas si el usuario lanza un nuevo análisis o limpia los resultados.
- Se implementa un bloqueo de reentrancia (`isAnalyzingRef`) para evitar múltiples llamadas paralelas accidentales si el usuario presiona repetidamente el botón.

### Etapa 4 — Componente de vista previa `SensitiveDataPreview`

**Archivo creado:** `src/views/critical-incidents/components/SensitiveDataPreview.tsx`

Componente presentacional desacoplado y sin estado propio (R5), responsable de visualizar los estados y resultados de la detección de datos sensibles.

**Comportamiento por estados (R9):**

1. **Inactivo (`!isAnalyzing && !analysisError && !hasAnalyzed`):** No se renderiza en el DOM (`null`).
2. **Cargando (`isAnalyzing`):** Muestra un skeleton animado de tres líneas (`animate-pulse`) con spinner circular e indicador textual en español.
3. **Error (`analysisError`):** Contenedor con ícono `AlertCircle`, mensaje detallado en español y botón `Button` (`variant="outline"`, `size="sm"`) para reintentar la llamada.
4. **Texto limpio (`!hasSensitiveData`):** Panel en tonos verdes (`accent-ia`) con ícono `ShieldCheck`, aviso de que la revisión es heurística y confirmación explícita de anonimización; permite enviar a revisión cuando corresponde.
5. **Datos sensibles detectados (`hasSensitiveData`):**
   - **Encabezado:** Ícono `ShieldAlert` en rojo semántico (`perf-fail`), título con el número de coincidencias encontradas y botón `X` de descarte.
   - **Badges por categoría:** Etiquetas visuales (`student_name`, `teacher_name`, `school_name`, `other_pii`) con conteos exactos utilizando `SENSITIVE_CATEGORY_LABELS`.
   - **Texto con highlights:** Renderizado del texto original con las palabras sensibles envueltas en etiquetas `<mark>` con fondo tenue (`bg-perf-fail/15`), texto rojo (`text-perf-fail`) y tooltip descriptivo con la categoría.
   - **Aviso pedagógico:** Mensaje de confidencialidad y recordatorio de que el texto debe corregirse manualmente en el campo del formulario.

### Etapa 5 — Integración en el asistente `IncidentWizard`

**Archivo modificado:** `src/views/critical-incidents/components/IncidentWizard.tsx`

Se integró el flujo de detección en el asistente de talleres prácticos de incidentes críticos, manteniendo el formulario `IncidentStepForm.tsx` puro y desacoplado (R5).

**Detalles de la integración:**
- **Hook `useSensitiveDataDetector`:** Instanciado a nivel de wizard para compartir estado entre la botonera y el preview.
- **Botón "Detectar datos sensibles":** Agregado en la barra de acciones inmediatamente a la izquierda del botón "Siguiente". Diseñado con `variant="outline"`, ícono `Shield`, estado `isLoading` durante el análisis y deshabilitado si el texto del paso actual está en blanco.
- **Montaje del preview:** `SensitiveDataPreview` se monta condicionalmente justo debajo del campo de texto de `IncidentStepForm` ante estados de análisis, error o resultados disponibles.
- **Limpieza contextual:** Los cambios en los valores del relato invalidan la revisión y su confirmación. El asistente solo permite enviar o pedir un impulso cuando se vuelve a revisar y confirmar exactamente el texto actual.

### Etapa 6 — Documentación final y protocolo de pruebas

**Archivo actualizado:** `HU05_GUIA.md`

Se completó la documentación consolidada del módulo de anonimización (RF-05 / RNF-01), definiendo los protocolos de prueba manual para validar la detección, la respuesta visual y los casos de borde, así como el registro de discrepancias y trabajo pendiente con backend.

---

## Cómo probar

1. **Iniciar el frontend y el backend** según sus respectivos archivos de entorno. La revisión con IA necesita `IA_API_KEY` en el `.env` del backend; sin ella, solo revisan las reglas y se avisa.
2. **Acceder a un taller de incidentes críticos:**
   - Con el marco teórico aprobado (o simulado a través del entorno de desarrollo), abrir el asistente del primer taller disponible.
3. **Prueba de detección de datos sensibles (Caso positivo):**
   - Completar los pasos del relato con datos sensibles evidentes. Por ejemplo:
     > *"Durante la clase en la Escuela República de Chile, la profesora guía Marcela Soto nos pidió organizar a los estudiantes en grupos. El alumno Juanito Pérez y la alumna Martina comenzaron a discutir fuertemente."*
   - Presionar el botón **"Detectar datos sensibles"** (ubicado junto al botón "Siguiente").
   - Verificar que el botón muestre el estado de análisis local y que:
     - El encabezado señale el número de coincidencias detectadas.
     - Los badges muestren el conteo agrupado por categorías (*Nombre de alumno*, *Nombre de docente*, *Nombre de establecimiento*).
     - El texto aparezca con los nombres propios e instituciones envueltos en `<mark>` con fondo suave y texto en color semántico rojo (`perf-fail`).
     - Al pasar el cursor sobre las palabras resaltadas, el tooltip del navegador (`title`) indique la categoría del dato.
4. **Prueba de corrección y texto limpio (Caso negativo):**
   - Modificar manualmente el texto en el textarea para anonimizarlo pedagógicamente:
     > *"Durante la clase en una escuela municipal básica, la profesora guía nos pidió organizar a los estudiantes en grupos. Un estudiante de tercer año básico y su compañera comenzaron a discutir fuertemente."*
   - Volver a presionar **"Detectar datos sensibles"**.
   - Verificar que el panel advierta que la comprobación es heurística y muestre la confirmación explícita de anonimización.
5. **Prueba de ciclo de vida al cambiar de paso:**
   - Presionar "Siguiente" para avanzar al paso 2 (*Conflicto*).
   - Verificar que el panel de detección anterior desaparece automáticamente y el nuevo paso inicia limpio.
6. **Prueba de la IA (nombre suelto):**
   - Escribir en una respuesta un nombre que las reglas no ven, por ejemplo *"Después benjita no quiso trabajar"*, y apretar **"Detectar datos sensibles"**.
   - Verificar que aparezca solo esa pregunta, con "benjita" resaltado, y que "Pedir impulso" quede bloqueado.
7. **Verificación:** `npm run lint` y `npm test`.

---

## Discrepancias y pendientes del módulo

| Tema | Detalle | Referencia |
|---|---|---|
| **Validación del envío** | La interfaz exige revisar y confirmar antes de enviar o pedir un impulso. "Pedir impulso" vuelve a revisarse en el backend (reglas e IA); "Enviar trabajo a revisión" no: su único filtro es la revisión del frontend. | RF-05, RNF-01 |
| **Cobertura** | Las reglas locales no reconocen nombres sueltos; la IA sí, pero puede equivocarse, y si no está disponible solo revisan las reglas. El estudiante debe revisar el texto y confirmar. | RF-05, RNF-01 |
| **Edad exacta** | Hoy no se marca (las edades se permiten como contexto). Pendiente de confirmar con la profesora. | `AI_GUIDELINES.md` §8 |
| **Acceso a la IA** | La clave (`IA_API_KEY`) se configura solo en el backend, en Render y en el `.env` local. | HU-02 |




