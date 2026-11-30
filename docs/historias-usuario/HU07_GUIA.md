# HU-07 — Biblioteca de innovaciones pedagógicas

## Historia de usuario

**Como** estudiante y profesor guía,
**quiero** consultar trabajos reales realizados en los talleres y publicados de forma anónima,
**para** conocer propuestas de innovación pedagógica desarrolladas en la práctica.

## Estado actual

La biblioteca (`/estudiante/innovaciones` y `/docente/innovaciones`) lee los
casos **publicados** de `GET /innovaciones/?publicada=true`, con búsqueda,
filtro por categoría y detalle con los pasos para adaptarlos. El autor de cada
caso no se muestra.

| Capa | Archivo |
|---|---|
| Tipos y categorías | `views/innovations/models/innovation.ts` |
| Llamada a la API | `services/innovationService.ts` |
| Carga y filtros | `views/innovations/hooks/useInnovations.ts` |
| Pantalla | `views/innovations/InnovationsView.tsx` y `components/` |

Los casos se cargan en el backend con `python manage.py loaddata innovaciones`
(5 casos ilustrativos) o desde `/admin/`.

La publicación de trabajos reales de estudiantes (envío, revisión y
anonimización) usaba Cloud Firestore y se quitó junto con Firebase. El código
anterior queda en el historial de Git.

## Criterios de aceptación

| Criterio | Estado |
|---|---|
| Estudiantes y docentes pueden consultar la biblioteca | ✅ |
| Se puede buscar y filtrar | ✅ por categoría y palabra clave |
| El catálogo no muestra correo ni nombre del autor | ✅ |
| Cada trabajo publicado es una entrega real con nota oficial de 6,0 o más | ❌ Pendiente |
| Un docente revisa y anonimiza antes de publicar | ❌ Pendiente (hoy solo desde `/admin/`) |
| Filtrar por taller | ❌ El modelo del backend no guarda el taller |

## Qué falta (B-9)

1. Decidir cómo un trabajo enviado pasa a la biblioteca.
2. Guardar en `Innovacion` el taller y la nota, si se quiere filtrar por taller.
3. Definir con la institución el consentimiento del estudiante para difundirlo.

## Cómo probar

1. Backend encendido, con los casos cargados, y `VITE_API_URL` en `.env`.
2. Iniciar sesión como estudiante o profesor y abrir **Innovaciones**.
3. Buscar una palabra, filtrar por categoría y limpiar los filtros.
4. Abrir un caso y cerrar el detalle.
5. Revisar a 360 px que no haya desplazamiento horizontal.

Pruebas automáticas: `src/views/innovations/InnovationsView.test.tsx`.
