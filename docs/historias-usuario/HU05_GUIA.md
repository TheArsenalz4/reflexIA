# Guía de desarrollo — HU-05: Anonimización y Resguardo de Datos Sensibles

## Descripción general

Este módulo implementa una **verificación local y heurística** de datos sensibles en relatos (RF-05 / RNF-01). Busca RUT, correos, teléfonos y nombres que aparecen junto a roles o nombres de establecimientos, y destaca las coincidencias para que el estudiante las anonimice.

La verificación no envía texto a terceros y **no garantiza detectar todos los identificadores**. Antes de enviar un trabajo o pedir un impulso, el estudiante debe revisar el relato y confirmar que reemplazó los datos personales por etiquetas generales. El backend repite comprobaciones locales de identificadores antes de enviar el relato confirmado a OpenRouter para generar el impulso.

Criterios de aceptación de RF-05 / RNF-01 y dónde se cumplen:

| Criterio | Dónde |
|---|---|
| Validación previa del texto antes de evaluación | Botón "Detectar datos sensibles" en el asistente |
| Detección de identificadores habituales | `localSensitiveDataService.detectSensitiveData` |
| Bloqueo del procesamiento y solicitud de anonimización | `SensitiveDataPreview` destaca coincidencias y solicita confirmación explícita |

> **Alcance:** este detector es local y no requiere API key. Sus reglas son heurísticas: el estudiante debe revisar cuidadosamente nombres, establecimientos y cualquier combinación que permita identificar a alguien.

### Ubicación en el código

```text
src/
├── models/
│   └── sensitiveData.ts                 # Categorías e interfaces
├── services/
│   └── localSensitiveDataService.ts     # Reglas locales sin llamadas de red
└── views/
    └── critical-incidents/
        ├── components/
        │   ├── SensitiveDataPreview.tsx # Vista previa con palabras destacadas en rojo
        │   └── IncidentWizard.tsx       # (modificado) Instancia el hook, botón y preview
        └── hooks/
            └── useSensitiveDataDetector.ts  # Hook de lógica y estado de la detección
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

1. **Iniciar el frontend y el backend** según sus respectivos archivos de entorno. Este detector local no requiere una API key.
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
6. **Verificación de tipado estático:**
   ```bash
   npx tsc --noEmit
   ```
   Debe completar sin ningún error de TypeScript (código 0).

---

## Discrepancias y pendientes del módulo

| Tema | Detalle | Referencia |
|---|---|---|
| **Validación del envío** | La interfaz exige una revisión local y confirmación explícita antes de enviar o pedir un impulso. El backend vuelve a comprobar identificadores antes de enviar texto a OpenRouter; la cobertura de esas reglas sigue siendo heurística. | RF-05, RNF-01 |
| **Cobertura de las reglas locales** | Las expresiones regulares no reconocen todos los nombres ni identificadores. La persona estudiante debe revisar el texto; el backend vuelve a bloquear patrones evidentes antes de llamar a OpenRouter. | RF-05, RNF-01 |
| **Acceso a la IA generativa** | La clave OpenRouter se configura solo en backend. La generación no funciona hasta que el despliegue tenga `OPENROUTER_API_KEY` y un modelo disponible. | HU-02 |




