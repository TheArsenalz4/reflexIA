# Cambios realizados: landing page de ReflexIA

## Objetivo

Construir una página descriptiva para presentar ReflexIA, el ciclo de reflexión
profesional docente y los perfiles a los que se dirige el proyecto.

## Cambios incluidos

- Se agregó una página de inicio adaptable a móviles, tabletas y escritorio,
  construida con React, TypeScript, Tailwind y los tokens visuales existentes.
- Se incorporaron secciones sobre el propósito del proyecto, las etapas del
  ciclo reflexivo, sus principios y los perfiles de estudiante y profesor guía.
- Se añadieron enlaces hacia las vistas existentes de estudiante (`/estudiante`)
  y docente (`/docente`). No se presenta un flujo de inicio de sesión, ya que
  todavía no está implementado.
- Se configuró la ruta `/` para mostrar la landing y el fallback de rutas
  desconocidas para regresar a ella.
- Se actualizó el mapa de rutas del [`README.md`](../../README.md).
- El contenido distingue el propósito del proyecto de las funciones de un
  prototipo que aún pueden estar en desarrollo o demostración.

## Archivos modificados

- [`src/views/landingpage/LandingPage.tsx`](../../src/views/landingpage/LandingPage.tsx)
- [`src/App.tsx`](../../src/App.tsx)
- [`README.md`](../../README.md)

## Validación

- Verificación TypeScript y compilación de producción con `npm run build`.

## Cambios de la validación con la profesora (30-11-2026)

- El ciclo reflexivo pasa a ser **Identificar → Analizar → Teorizar →
  Transformar**, según el documento "Ciclo reflexivo del proceso" que envió la
  profesora. Reemplaza "Comprende, Analiza, Reflexiona, Propón" y las
  redacciones propuestas en CAM-01 y CAM-02.
- CAM-03: "Reflexión con fundamento" suma la experiencia de quien vivió el
  incidente y el aporte de sus pares (la retroalimentación entre pares todavía
  no está implementada).
- CAM-04: la IA entrega orientaciones "para profundizar el análisis que
  realizas", no "para pensar".
- Las descripciones de los cuatro pasos son un resumen del documento y falta que
  la profesora las confirme.
- La sección "El proyecto" muestra el **propósito** y el **objetivo de
  aprendizaje** del documento "Fundamentación para la plataforma", copiados sin
  cambios.
- La misma sección muestra la **Regla de Oro** y los tres **niveles de
  reflexión**, también copiados sin cambios. Queda fuera la fundamentación
  extensa.
- Los botones que llevan al inicio de sesión ya no hablan de prototipo:
  "Explorar plataforma" pasa a **"Iniciar sesión"** y "Explorar el prototipo" a
  **"Entrar a ReflexIA"**, con el texto que lo acompaña.
- Se quitan la nota "Prototipo en desarrollo" y las frases que presentaban la
  plataforma como un proyecto por hacer.
