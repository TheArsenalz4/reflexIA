# ReflexIA — Plataforma de Práctica Profesional Pedagógica

ReflexIA es una aplicación web orientada a la práctica profesional docente de la Universidad Central de Chile (`@ucen.cl`), diseñada para estructurar la reflexión pedagógica profunda, acompañar el análisis de incidentes críticos de aula mediante inteligencia artificial formativa y resguardar la privacidad ética de los relatos escolares.

**Sitio publicado:** **https://reflex-ia-iota.vercel.app** (Vercel) · **API:** **https://reflexia-backend.onrender.com/api** (Render, repositorio [reflexIA_BackEnd](https://github.com/jimm-96/reflexIA_BackEnd)).

---

## 📋 Requisitos Funcionales (RF) y Estado de Implementación

| Código | Historia | Rol Principal | Estado | Descripción |
|---|---|---|---|---|
| **RF-01** | [HU-01](./docs/historias-usuario/HU01_GUIA.md) | Administrador | ✅ **Implementado** | Gestión autónoma de la lista de correos autorizados (API de Django) mediante altas individuales, cargas masivas con vista previa, filtros de búsqueda, revocación inmediata y resumen de métricas para 3 roles (`student`, `teacher`, `admin`). |
| **RF-02** | [HU-02](./docs/historias-usuario/HU02_GUIA.md) | Profesor guía | ✅ **Implementado** | "El Impulso" genera preguntas orientadoras con OpenRouter desde el backend, con contexto RAG de los materiales del proyecto; revisión docente y límite de intentos en la API. |
| **RF-03** | [HU-03](./docs/historias-usuario/HU03_GUIA.md) | Estudiante | ✅ **Implementado** | Asistente paso a paso (*Step Wizard*) con referencias teóricas en pantalla para guiar el registro, análisis y autoguardado de borradores en la API de Django. |
| **RF-04** | [HU-04](./docs/historias-usuario/HU04_GUIA.md) | Estudiante | ✅ **Implementado** | Evaluación diagnóstica del marco teórico con banco de 30 preguntas, temporizador dinámico y bloqueo automático de los talleres prácticos hasta aprobar. Contra la API: el servidor corrige y calcula la nota, y el estudiante ve cuántas respuestas fueron correctas e incorrectas, no cuáles. |
| **RF-05** | [HU-05](./docs/historias-usuario/HU05_GUIA.md) | Estudiante | ✅ **Implementado** | Verificación local heurística de datos sensibles, coincidencias destacadas y confirmación de revisión; no envía borradores a terceros para detectarlos. |
| **RF-06** | [HU-06](./docs/historias-usuario/HU06_GUIA.md) | Profesor guía | ✅ **Implementado** | Panel de control en `/docente/plazos` para definir fechas límite y límites de intentos de revisión por actividad (marco teórico y talleres 1 a 4). |
| **RF-07** | [HU-07](./docs/historias-usuario/HU07_GUIA.md) | Estudiante y Docente | 🟡 **Parcial** | Biblioteca de casos publicados (API de Django) con búsqueda y filtro por categoría. La publicación de trabajos de estudiantes está pendiente (B-9). |
| **RF-08** | [HU-08](./docs/historias-usuario/HU08_GUIA.md) | Todos los roles | ✅ **Implementado** | Inicio de sesión contra la API de Django con autorización por whitelist, con redirección inteligente por rol a `/estudiante`, `/docente` o `/admin`. |
| **HU-09** | [HU-09](./docs/historias-usuario/HU09_GUIA.md) | Profesor guía y estudiante | 🟡 **Integración parcial** | Editor docente con importación de preguntas desde CSV. El asistente del estudiante usa la plantilla por defecto hasta que el backend guarde la estructura (B-9). |

---

## 🔒 Requisitos No Funcionales (RNF) y Atributos de Calidad

* **RNF-01: Privacidad y Confidencialidad**
  * Verificación local heurística de datos identificables; el estudiante revisa el relato y confirma que lo anonimizó antes de enviarlo o pedir orientación a la IA.
* **RNF-02: Seguridad y Control de Acceso**
  * Autenticación restringida a cuentas con dominio `@ucen.cl` registradas y activas en la whitelist de la API de Django. No se almacena ni solicita RUT en ninguna etapa del sistema.
* **RNF-03: Compatibilidad y Responsividad**
  * Interfaz 100% responsiva diseñada para dispositivos móviles desde 360 px, tablets y computadores de escritorio con soporte de temas y fuentes tipográficas accesibles (Inter y Plus Jakarta Sans).
* **RNF-04: Usabilidad y Navegación Rápida**
  * Acceso en un **máximo de 2 clics** a cualquier taller o marco teórico desde los paneles de navegación, con layouts especializados para cada rol.
* **RNF-05: Rendimiento**
  * Optimización de empaquetado con Vite, code-splitting con `React.lazy` y `Suspense`, y respuesta ágil del motor de inferencia de IA.

---

## 📂 Estructura de Directorios

El código fuente sigue una arquitectura modular orientada a características (*Feature-Driven Development*):

```text
src/
├── assets/                  # Estilos globales (tokens.css) y recursos
├── components/              # Componentes UI globales (Button, Modal, Table, Dropzone, ErrorBoundary)
├── context/                 # Contextos de React (AuthContext: sesión contra la API)
├── hooks/                   # Custom hooks globales (useAuth, useWorkshops, etc.)
├── layouts/                 # Diseños envolventes por rol (AdminLayout, TeacherLayout, StudentLayout)
├── models/                  # Tipos TypeScript y contratos compartidos (whitelist, theoryQuiz, criticalIncident, etc.)
├── services/                # Capa de servicios (apiClient, sesión, detector local, talleres, etc.)
├── utils/                   # Utilidades de almacenamiento (userStorage), fechas y validadores de email institucional
└── views/                   # Vistas principales de la aplicación
    ├── admin-whitelist/     # HU-01: Panel de gestión de la whitelist
    ├── auth/                # HU-08: Formulario de inicio de sesión institucional
    ├── critical-incidents/  # HU-03: Asistente guiado de incidentes críticos
    ├── theory-verification/ # HU-04: Verificación diagnóstica del marco teórico
    ├── work-pacing/         # HU-06: Panel docente de plazos e intentos
    ├── workshop-structure/  # HU-09: Estructura de talleres (pantalla oculta hasta B-9)
    ├── student-dashboard/   # Dashboard "Mi progreso" del estudiante
    ├── reflections/         # HU-02: Revisión docente de la retroalimentación de la IA
    ├── teacher-dashboard/   # Panel del profesor guía: seguimiento de estudiantes (datos de la API)
    ├── innovations/         # HU-07: Biblioteca de innovaciones pedagógicas
    ├── repository/          # Repositorio de talleres prácticos
    └── landingpage/         # Página pública de bienvenida
```

---

## 🗺️ Mapa de Rutas de la Aplicación

| Ruta | Layout | Vista | Estado | Descripción |
|---|---|---|---|---|
| `/` | — | LandingPage | ✅ Listo | Presentación de la plataforma y acceso al inicio de sesión |
| `/iniciar-sesion` | — | LoginView | ✅ Listo | Formulario de acceso institucional con correo `@ucen.cl` y contraseña, con enlace a "¿Olvidaste tu contraseña?" |
| `/crear-contrasena?uid=…&token=…` | — | CreatePasswordView | ✅ Listo | Enlace del correo (invitación o recuperación): crear la contraseña. Vence a las 72 horas |
| `/recuperar-contrasena` | — | RecoverPasswordView | ✅ Listo | Pedir por correo el enlace para crear una contraseña nueva |
| `/admin/mi-cuenta`, `/docente/mi-cuenta`, `/estudiante/mi-cuenta` | Layout del rol | AccountView | ✅ Listo | Corregir el nombre y cambiar la contraseña. Al entrar sin nombre, el layout lo pide en un modal obligatorio |
| `/admin` → `/admin/whitelist` | AdminLayout | WhiteListView | ✅ Listo | Gestión de la whitelist contra la API (`/usuarios/`), con invitaciones por correo y "Reenviar invitación" |
| `/docente/reflexiones` | TeacherLayout | ReflectionsView | ✅ Listo | Revisión, edición y validación de la retroalimentación de la IA |
| `/docente` | TeacherLayout | TeacherDashboardView | ✅ Listo (datos de la API) | Seguimiento semanal de estudiantes: resumen, filtros por situación y avance en marco teórico y talleres. Ver [`PANEL_DOCENTE_GUIA.md`](./docs/historias-usuario/PANEL_DOCENTE_GUIA.md) |
| `/docente/plazos` | TeacherLayout | DeadlinesView | ✅ Listo | Regulación del ritmo de trabajo: plazos e intentos |
| `/docente/innovaciones` | TeacherLayout | InnovationsView | ✅ Listo (datos de la API) | Biblioteca compartida con el estudiante |
| `/estudiante` | StudentLayout | StudentDashboardView | ✅ Listo | Dashboard "Mi progreso reflexivo" |
| `/estudiante/marco-teorico` | StudentLayout | TheoryQuizView | ✅ Listo | Evaluación diagnóstica obligatoria del marco teórico |
| `/estudiante/talleres` | StudentLayout | RepositoryView | ✅ Listo | Repositorio de talleres con bloqueo condicional |
| `/estudiante/talleres/:workshopId` | StudentLayout | CriticalIncidentView | ✅ Listo | Asistente de incidentes críticos del taller seleccionado |
| `/estudiante/innovaciones` | StudentLayout | InnovationsView | ✅ Listo (datos de la API) | Casos filtrables por categoría y palabra clave |
| `*` (fallback) | — | — | ✅ Listo | Redirección por defecto a la página de bienvenida `/` |

---

## 🚀 Puesta en Marcha Local

La documentación complementaria está organizada por tema en [`docs/`](./docs/README.md).

### Prerrequisitos
- Node.js 18+ y npm instalados.

### Instalación y ejecución
```bash
# 1. Clonar el repositorio
git clone https://github.com/gvbr-iel/reflexIA.git
cd reflexIA

# 2. Instalar dependencias
npm install

# 3. Iniciar servidor de desarrollo
npm run dev
```

Para iniciar sesión hay que levantar además el backend ([reflexIA_BackEnd](https://github.com/jimm-96/reflexIA_BackEnd)) en `http://127.0.0.1:8000` y definir `VITE_API_URL=http://localhost:8000/api` en el `.env` del frontend (ver `.env.example`). Para generar impulsos reales, configura `OPENROUTER_API_KEY` y opcionalmente `OPENROUTER_MODEL` en el entorno privado del backend, no en Vite. Crea las cuentas como indica [HU08_GUIA.md](./docs/historias-usuario/HU08_GUIA.md).

### Despliegue

- **Frontend:** **Vercel** (plan gratuito), desde `main`: https://reflex-ia-iota.vercel.app
- **Backend:** **Render** (plan gratuito), en el repositorio [reflexIA_BackEnd](https://github.com/jimm-96/reflexIA_BackEnd): https://reflexia-backend.onrender.com (la API en `/api`). Tras 15 minutos sin visitas se duerme y la primera petición puede tardar cerca de un minuto.
- La dirección de la API llega por la variable `VITE_API_URL` (`https://reflexia-backend.onrender.com/api`), definida en el panel de Vercel; no se escribe en el código. Cambiarla exige un **Redeploy**.

Pasos, variables y verificación: guía [`integracion-y-despliegue.md`](https://github.com/jimm-96/reflexIA_BackEnd/blob/main/docs/integracion-y-despliegue.md) del backend (tareas F-9 y B-6).

### Comprobaciones de calidad
```bash
# Verificación estricta de tipos TypeScript
npm run lint

# Compilación de producción
npm run build

# Pruebas (Jest + React Testing Library)
npm test
```

Catálogo de pruebas y cómo escribir una nueva: [`docs/pruebas.md`](./docs/pruebas.md).
