# HU-08: Inicio de sesión institucional multi-rol

## Historia de usuario

**Como** usuario de la plataforma ReflexIA (estudiante, profesor guía o administrador),  
**quiero** iniciar sesión de forma segura con mi correo institucional `@ucen.cl` y contraseña,  
**para** acceder al espacio correspondiente a mi rol y resguardar la privacidad de los datos personales, sin emplear identificadores sensibles como el RUT.

---

## Criterios de aceptación

1. **Formulario unificado:** solicita correo institucional `@ucen.cl` y contraseña.
2. **Validación en dos etapas, en la API de Django:**
   - **Autenticación:** `POST /api/auth/token/` valida la contraseña y entrega un token.
   - **Autorización:** `GET /api/auth/yo/` comprueba que el correo esté activo en la whitelist y devuelve su rol (`student`, `teacher` o `admin`).
3. **Redirección por perfil:** `student` → `/estudiante`; `teacher` → `/docente`; `admin` → `/admin/whitelist`.
4. **Protección de rutas (`RequireStudent` / `RequireAuth`):** sin sesión redirige a `/iniciar-sesion`, recordando la página; con un rol ajeno, al inicio de su propio rol. Después de entrar, se vuelve a esa página si es del panel del rol.
5. **Revocación:** la sesión abierta vuelve a consultar la API cada minuto y al volver a la pestaña. La API además rechaza de inmediato cada petición de un correo revocado. Un corte de conexión en esa revisión no cierra la sesión.
6. **Sesión vencida:** el token dura `TOKEN_HORAS` (2 horas) desde que se inicia sesión. Cuando la API responde `401` con `sesion_vencida` (en la revisión periódica o en cualquier petición), la sesión se cierra, la guarda manda al login y este muestra "Tu sesión venció. Vuelve a iniciar sesión para continuar donde estabas".
7. **Contraseñas incorrectas:** el login muestra el mensaje del servidor con los intentos que quedan. Tras 5 fallos, la API responde `429` (`cuenta_bloqueada`) y el login dice cuántos minutos faltan, en vez de un problema de conexión. Como el servidor cuenta también los correos que no existen, esto no revela cuáles están registrados.
8. **Privacidad:** no se solicita ni almacena RUT.
9. **Cierre de sesión:** cada layout incluye el botón **Salir** y muestra el correo del usuario. Cerrar sesión avisa al servidor (`POST /auth/salir/`).

---

## Archivos involucrados

- `src/services/apiClient.ts`: puerta de entrada a la API (token y formato de errores). Un `401` cierra la sesión e indica si fue porque venció. Pruebas en `apiClient.test.ts`.
- `src/services/session.ts`: token (en `localStorage`), usuario en memoria y aviso de cierre con su motivo (`expired` o `closed`).
- `src/services/authService.ts`: inicio, restauración y cierre de sesión (este último borra la sesión local y avisa al servidor con `POST /auth/salir/`). Pruebas en `authService.test.ts`.
- `src/context/AuthContext.tsx` y `src/hooks/useAuth.ts`: estado de la sesión para toda la app, incluido el aviso de sesión vencida (`sessionNotice`). Pruebas en `AuthContext.test.tsx`.
- `src/components/RequireStudent.tsx`: guarda de rutas.
- `src/views/auth/LoginView.tsx`: formulario. Pruebas en `LoginView.test.tsx`.
- `src/utils/userStorage.ts`: separa los datos locales por usuario (hoy, por correo).
- `.env`: `VITE_API_URL` con la dirección de la API. Es obligatoria: si falta, `apiClient` responde con un error que explica cómo definirla.

---

## Cómo levantarlo

1. Levanta el backend ([reflexIA_BackEnd](https://github.com/jimm-96/reflexIA_BackEnd)) en `http://127.0.0.1:8000` con `python manage.py migrate` y `python manage.py runserver`.
2. En el `.env` del frontend define `VITE_API_URL=http://localhost:8000/api` (ver `.env.example`).
3. Levanta el frontend con `npm run dev` y ábrelo en `http://localhost:5173`. Usa `localhost` y no `127.0.0.1`: es el origen que el backend autoriza por CORS.

## Alta de usuarios

No hay registro público. En `/admin/` de Django:

1. **Usuarios autorizados:** agrega el correo `@ucen.cl` con su rol (o, con un administrador, desde `/admin/whitelist` de la app). El backend crea su cuenta de Django sin contraseña.
2. **Usuarios:** abre esa cuenta y ponle una contraseña. Entrégala por un canal seguro y no la guardes en el repositorio.

Un superusuario que no esté en la whitelist no puede entrar a la aplicación, porque no tiene rol.

---

## Estado de la migración desde Firebase

El inicio de sesión ya no usa Firebase Authentication. **Todo lo que todavía lee o escribe en Firestore dejó de funcionar**, porque sus reglas exigían una sesión de Firebase:

- Panel docente `/docente`, notas y nombres.

La vista `/admin/whitelist` ya usa la API (`/usuarios/`, F-3).
- Publicación del avance del estudiante (falla en silencio).
- Estructura de talleres configurable.
- Envío y publicación de trabajos en la biblioteca de innovaciones.

Cada una se recupera al conectarla a la API.

## Pendientes

- Activación de cuenta por correo y creación de contraseña (CAM-05).
- Producción: servir la API en el mismo dominio o habilitar CORS en el backend y definir `VITE_API_URL`.
- Los borradores e intentos guardados en el navegador con el identificador de Firebase ya no se muestran.
