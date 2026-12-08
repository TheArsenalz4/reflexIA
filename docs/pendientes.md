# Pendientes de ReflexIA

Actualizado el 08-12-2026. Lista solo lo que falta para cumplir los requisitos de [`especificacion/04-requisitos.md`](./especificacion/04-requisitos.md). Lo que ya funciona está en [`checklist-estado-app.md`](./checklist-estado-app.md).

## 1. Para usar la plataforma con estudiantes

| # | Qué falta | Repo |
|---|---|---|
| 1 | Desplegar en Render la versión actual del backend. Producción todavía no tiene las contraseñas por correo ni la IA. | Backend |
| 2 | Cargar la whitelist real de estudiantes y docentes (B-5). Hoy solo hay cuentas de prueba. | Backend |

## 2. Requisitos funcionales incompletos

| # | Requisito | Qué falta | Depende de | Repo |
|---|---|---|---|---|
| 3 | RF-07 Innovaciones | Publicar los trabajos del Taller 4 con nota 6,5 o más (reunión del 30-11). Hoy se muestran 5 casos de ejemplo, y el modelo `Innovacion` no guarda taller, nota ni trabajo de origen (B-9). | Pregunta 2 | Ambos |
| 4 | RF-06 Plazos | Aplicar la fecha límite de cada taller: al vencer, poner la nota 1,0 y abrir el taller siguiente; al agotar los intentos, cerrar el taller (GAP-05). Hoy la fecha se guarda, pero nada la revisa. | Pregunta 1 | Ambos |
| 5 | RF-06 Plazos | Guardar en el backend el plazo y los intentos del marco teórico. Hoy quedan en el navegador del docente y no se aplican. | — | Ambos |
| 6 | RF-04 Marco teórico | Habilitar desde la app a un estudiante que agotó los 9 intentos. Lo hace el administrador; hoy solo es posible como superusuario en `/admin/` de Django. | — | Ambos |
| 7 | RF-02 IA | Reemplazar la escala provisoria de niveles por la de la profesora y subir `VERSION_RUBRICA` (backend, `rubricas.py`). | Preguntas 3 y 4 | Backend |
| 8 | RF-05 Privacidad | Revisar los datos sensibles en el backend también al "Enviar trabajo a revisión". Hoy ese envío solo pasa por la revisión del frontend. | — | Backend |

## 3. Requisitos no funcionales sin cumplir o sin verificar

| # | Requisito | Qué falta | Repo |
|---|---|---|---|
| 9 | RNF-02 Seguridad | Bitácora de auditoría: registrar qué docente validó cada nota y sus cambios. Hoy `Evaluacion` y `Retroalimentacion` no guardan al docente. | Ambos |
| 10 | RNF-03 Compatibilidad | Verificar que no haya desborde horizontal entre 360 y 1920 px, y que Lighthouse móvil supere 90. | Frontend |
| 11 | RNF-04 Usabilidad | Verificar que cualquier taller o el marco teórico se alcance en 2 clics desde el panel. | Frontend |
| 12 | RNF-05 Rendimiento | Medir en producción que el impulso responda en 10 s o menos. En local tarda de 2,5 a 7 s. | — |
| 13 | RNF-06 Disponibilidad | Exige 99 %. El plan gratuito de Render se duerme tras 15 minutos sin uso, y el primer acceso tarda cerca de un minuto. Decidir si se acepta. | Backend |
| 14 | RNF-07 Respaldo | Verificar que TiDB respalde a diario y probar una restauración. | Backend |

## 4. Preguntas para la profesora

Bloquean las tareas 3, 4 y 7. La lista completa está en [`checklist-estado-app.md`](./checklist-estado-app.md), sección 13.

1. ¿La fecha límite bloquea la entrega de un taller? Si es así, ¿se pone la nota mínima y se abre el taller siguiente?
2. ¿La publicación de una innovación es automática o la hace el profesor guía? ¿Requiere el consentimiento del estudiante?
3. ¿Puede entregar la descripción de cada nivel (Inicial, Básico, Competente, Destacado) de cada criterio de las rúbricas?
4. ¿El indicador de cada criterio corresponde al nivel Competente (3) o al Destacado (4)?
5. ¿El Taller 4 (56 puntos) usa la misma escala del 60 % que los talleres 1 a 3?
