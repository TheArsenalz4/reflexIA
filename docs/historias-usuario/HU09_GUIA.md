# HU-09 — Configuración de la estructura de talleres

## Objetivo

Permitir que un profesor guía configure por separado la estructura formativa de
los talleres 1 a 4, reordene y active secciones, defina el mecanismo de entrada,
edite preguntas y revise una previsualización antes de guardar.

## Interfaz

La vista `/docente/estructura-talleres` vive dentro de `TeacherLayout`. El
selector de talleres cambia el documento que se está editando sin compartir
estado entre talleres. La vista permite:

- Activar/desactivar y ordenar las secciones. La plantilla predeterminada es:
  Objetivo y contexto → Rúbrica y escala de evaluación → Reconstrucción del
  incidente → Banco de prompts y análisis → Marco teórico con lecturas que
  ayudarán a resolver el taller → Retroalimentación con pares.
- Reordenarlas con controles accesibles para mover arriba/abajo.
- Elegir texto o relato descriptivo, o preguntas de alternativas.
- En el formato de alternativas, combinar preguntas de selección múltiple con
  respuesta abierta, y editar enunciados, alternativas y respuesta correcta.
- Importar preguntas de alternativas mediante un CSV; se agregan al final de
  las preguntas ya configuradas. El CSV no crea preguntas abiertas.
- Previsualizar las secciones activas y el formato seleccionado.
- Guardar los cambios o borrar la configuración del taller para volver a la
  plantilla predeterminada.

> **Estado actual.** La pantalla está **oculta**: sin ruta ni enlace en el menú. El asistente del estudiante usa la plantilla por defecto. Firebase se quitó y guardar la configuración necesita que el backend la reciba (B-9). Lo que sigue describe el editor tal como quedó en el código.

## Persistencia

No hay dónde guardar la configuración todavía (B-9).
`src/services/workshopStructureService.ts` entrega siempre la plantilla por
defecto y rechaza guardar o restablecer con un aviso. Cuando el backend la
reciba, la pauta de respuestas correctas debe guardarse aparte: el estudiante
nunca debe recibirla.

`evaluationType` admite `text` y `multiple-choice`. Las preguntas abiertas solo
guardan su enunciado y no tienen respuesta correcta.

### Importación CSV

La importación está disponible únicamente mientras el tipo de entrada sea
**Alternativas**. Cada fila crea una pregunta de selección múltiple; las
preguntas existentes (incluidas las abiertas) se conservan y las nuevas se
agregan al final. Se requiere una columna `pregunta`, al menos
`alternativa1` y `alternativa2`, y `respuestaCorrecta`. Se pueden agregar
`alternativa3` a `alternativa6`. La respuesta correcta debe coincidir exactamente
con el texto de una alternativa. Se aceptan archivos CSV separados por coma o
punto y coma, con celdas entre comillas cuando contengan el delimitador.

Ejemplo:

```csv
pregunta,alternativa1,alternativa2,alternativa3,respuestaCorrecta
"¿Qué promueve la reflexión pedagógica?","Analizar la práctica","Repetir la actividad","Evitar el diálogo","Analizar la práctica"
```

Se aceptan hasta 30 preguntas por taller entre las creadas manualmente y las
importadas. Si una fila no es válida, el archivo completo se rechaza y se
informa el número de fila que debe corregirse.

> **Marco teórico (30-11-2026).** La sección "theory-framework" se muestra en una
> columna a la derecha. El docente puede desactivarla, pero su posición en el
> orden de secciones ya no la mueve.

## Integración con el asistente del estudiante

Al entrar a `/estudiante/talleres/:workshopId`, HU-03 carga la plantilla por
defecto del taller. Las respuestas abiertas pasan por el control de datos
sensibles.

El relato conserva el control de datos sensibles. El Impulso y el contador
siguen ligados a la revisión del relato libre; el cuestionario no consume
intentos de IA.

## Estado y límites actuales

La sección de retroalimentación con pares se muestra como no disponible hasta
implementar el flujo compartido.
