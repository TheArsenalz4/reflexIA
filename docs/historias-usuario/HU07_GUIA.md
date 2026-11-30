# HU-07 — Biblioteca de innovaciones pedagógicas

## Historia de usuario

**Como** estudiante y profesor guía,
**quiero** consultar trabajos reales realizados en los talleres y publicados de forma anónima,
**para** conocer propuestas de innovación pedagógica desarrolladas en la práctica.

## Estado actual

La biblioteca (`/estudiante/innovaciones` y `/docente/innovaciones`) muestra
**solo cuatro ejemplos ficticios**, uno por etapa, con búsqueda y filtros por
taller y etiqueta. Los ejemplos están en `views/innovations/data/innovationExamples.ts`
y se señalan como **Ejemplo**, sin nota.

La publicación de trabajos reales (envío, revisión, anonimización y publicación)
usaba Cloud Firestore y se quitó junto con Firebase. El código anterior queda en
el historial de Git.

## Criterios de aceptación

| Criterio | Estado |
|---|---|
| Estudiantes y docentes pueden consultar la biblioteca | ✅ |
| Se puede buscar y filtrar por taller y etiquetas | ✅ (sobre los ejemplos) |
| Los ejemplos se distinguen de publicaciones reales | ✅ |
| Cada trabajo publicado es una entrega real con nota oficial de 6,0 o más | ❌ Pendiente |
| Un docente revisa y anonimiza antes de publicar | ❌ Pendiente |
| El catálogo no muestra correo ni nombre del autor | ❌ Pendiente |

## Qué falta (F-8 y B-9)

El backend tiene `/innovaciones/`, pero con otro formato (categoría, contexto,
desafío, actuación, impacto) que no calza con esta pantalla (taller, nota, tipo
de producto, trabajo). Antes de conectar hay que:

1. Decidir el formato y ajustar el modelo `Innovacion` (B-9) o la pantalla.
2. Decidir cómo un trabajo enviado pasa a la biblioteca.
3. Definir con la institución el consentimiento del estudiante para difundirlo.

## Cómo probar

1. Iniciar sesión como estudiante o profesor y abrir **Innovaciones**.
2. Buscar una palabra, filtrar por taller y por etiqueta, y limpiar los filtros.
3. Abrir un ejemplo y cerrar el detalle.
4. Revisar a 360 px que no haya desplazamiento horizontal.
