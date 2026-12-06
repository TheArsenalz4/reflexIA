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
9. **Cierre de sesión:** cada layout incluye el botón **Salir** y muestra el nombre del usuario (o su correo, si aún no lo escribe). Cerrar sesión avisa al servidor (`POST /auth/salir/`).
10. **Crear la contraseña por correo (CAM-05):** al autorizar un correo, el backend le envía una invitación con un enlace a `/crear-contrasena?uid=…&token=…`. Ahí la persona escribe su contraseña dos veces y la guarda (`POST /api/auth/crear-contrasena/`). El enlace sirve una vez y vence a las 72 horas; si no sirve, la página lo dice y ofrece pedir uno nuevo. Las reglas de la contraseña (al menos 8 caracteres, no muy común, no solo números, no parecida al correo) se muestran antes de escribirla, y si el servidor la rechaza se listan sus motivos. Crear la contraseña no inicia sesión: se ofrece ir al login.
11. **Recuperar la contraseña:** el login enlaza "¿Olvidaste tu contraseña?" a `/recuperar-contrasena`. Se escribe el correo y el servidor envía el mismo tipo de enlace (`POST /api/auth/recuperar/`). Siempre responde el mismo mensaje, exista o no el correo, para no revelar quién está autorizado. Con demasiados pedidos responde `429` (`demasiadas_peticiones`) y se muestra cuánto esperar.
12. **Mi cuenta (`/<rol>/mi-cuenta`):** desde la cabecera de cada rol. Permite corregir el nombre (`PATCH /api/auth/yo/`) y cambiar la contraseña con la actual (`POST /api/auth/cambiar-contrasena/`). Cambiarla cierra la sesión en los otros equipos; en este se sigue con el token nuevo que entrega el servidor.
13. **Nombre obligatorio al entrar:** si la sesión no tiene nombre (cuenta nueva o anterior a este paso), aparece un modal "Te damos la bienvenida a ReflexIA" que pide **Nombre** y **Apellido** por separado. No se puede cerrar hasta guardarlo; se guardan en una sola línea ("Ana" + "Pérez Soto" → "Ana Pérez Soto").
14. **Ver la contraseña:** los campos de contraseña (login, crear y Mi cuenta) tienen un botón con un ojo para mostrarla u ocultarla.

---

## Archivos involucrados

- `src/services/apiClient.ts`: puerta de entrada a la API (token y formato de errores). Un `401` cierra la sesión e indica si fue porque venció. Pruebas en `apiClient.test.ts`.
- `src/services/session.ts`: token (en `localStorage`), usuario en memoria y aviso de cierre con su motivo (`expired` o `closed`).
- `src/services/authService.ts`: inicio, restauración y cierre de sesión (este último borra la sesión local y avisa al servidor con `POST /auth/salir/`). Pruebas en `authService.test.ts`.
- `src/context/AuthContext.tsx` y `src/hooks/useAuth.ts`: estado de la sesión para toda la app, incluido el aviso de sesión vencida (`sessionNotice`). Pruebas en `AuthContext.test.tsx`.
- `src/components/RequireStudent.tsx`: guarda de rutas.
- `src/views/auth/LoginView.tsx`: formulario. Pruebas en `LoginView.test.tsx`.
- `src/services/passwordService.ts`: crear, recuperar y cambiar la contraseña. Pruebas en `passwordService.test.ts`.
- `src/views/auth/CreatePasswordView.tsx`, `RecoverPasswordView.tsx` y `AccountView.tsx` ("Mi cuenta"), con sus hooks en `src/views/auth/hooks/` y los componentes `AuthCard`, `PasswordInput` y `FormAlert` en `src/views/auth/components/`. Cada uno con su prueba.
- `src/components/WelcomeNameModal.tsx` y `NameFields.tsx`: modal del nombre obligatorio y los campos de nombre y apellido; la lógica está en `src/hooks/useNameForm.ts`. Guardan con `updateUserName` (`authService`) a través de `updateName` del `AuthContext`.
- `src/components/Modal.tsx`: con `dismissible={false}` no se puede cerrar (lo usa el modal del nombre).
- `src/utils/userStorage.ts`: separa los datos locales por usuario (hoy, por correo).
- `.env`: `VITE_API_URL` con la dirección de la API. Es obligatoria: si falta, `apiClient` responde con un error que explica cómo definirla.

---

## Cómo levantarlo

1. Levanta el backend ([reflexIA_BackEnd](https://github.com/jimm-96/reflexIA_BackEnd)) en `http://127.0.0.1:8000` con `python manage.py migrate` y `python manage.py runserver`.
2. En el `.env` del frontend define `VITE_API_URL=http://localhost:8000/api` (ver `.env.example`).
3. Levanta el frontend con `npm run dev` y ábrelo en `http://localhost:5173`. Usa `localhost` y no `127.0.0.1`: es el origen que el backend autoriza por CORS.

## Alta de usuarios

No hay registro público:

1. Un administrador autoriza el correo `@ucen.cl` con su rol en `/admin/whitelist` de la app (o en `/admin/` de Django). El backend crea su cuenta sin contraseña y le envía la invitación por correo.
2. La persona abre el enlace, crea su contraseña en `/crear-contrasena` e inicia sesión. La primera vez, la app le pide su nombre y apellido.
3. Si la invitación no llegó o venció, el administrador la reenvía con **Reenviar invitación** en la whitelist, o la persona usa "¿Olvidaste tu contraseña?" (le llega de nuevo la invitación).

Los correos los envía Brevo. En desarrollo, sin `BREVO_API_KEY` en el `.env` del backend, se muestran en la consola de `runserver` con su enlace. Configuración y limitaciones en `docs/correo-brevo.md` del repo `reflexIA_BackEnd`.

Un superusuario que no esté en la whitelist no puede entrar a la aplicación, porque no tiene rol.

---

## Migración desde Firebase

Terminada: el proyecto ya no usa Firebase ni Cloud Firestore. Quedan
pendientes en el backend la estructura configurable de talleres (oculta) y la
publicación de trabajos en la biblioteca de innovaciones, ambas en B-9.

## Pendientes

- Producción: cargar en Render `BREVO_API_KEY`, `DEFAULT_FROM_EMAIL`, `FRONTEND_URL` y `PASSWORD_RESET_TIMEOUT`, y probar el envío con un correo `@ucen.cl` real (paso 3.8 de `correo-brevo.md`).
- Producción: servir la API en el mismo dominio o habilitar CORS en el backend y definir `VITE_API_URL`.
- Los borradores e intentos guardados en el navegador antes del cambio de login ya no se muestran.
