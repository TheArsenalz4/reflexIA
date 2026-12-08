# Guía de desarrollo — HU-01: Gestión de la Whitelist de Correos Autorizados

## Descripción general

Este módulo implementa la **gestión de la whitelist** (lista de correos institucionales autorizados) para el rol **Administrador** (coordinador o profesor guía con perfil administrativo), en la ruta `/admin/whitelist` (RF-01, RNF-02).

> **Historia de usuario.** Como Administrador, quiero gestionar de forma autónoma la lista de correos institucionales autorizados mediante cargas masivas, revisión de estado y revocación de accesos, para controlar de manera eficiente y segura qué usuarios tienen acceso al sistema.

El administrador puede:

- Ver un **resumen de 5 métricas** de accesos activos, revocados y distribución por perfil (estudiantes, profesores guía y administradores).
- **Buscar** correos por texto y **filtrar** por estado (activo/revocado) y perfil (`student`, `teacher`, `admin`).
- **Autorizar** un correo individual especificando su perfil.
- Hacer una **carga masiva** desde un archivo CSV/TXT o pegando una lista, con **vista previa** en tiempo real antes de confirmar.
- **Revocar** un acceso de forma inmediata y **restablecerlo** cuando sea necesario.
- **Eliminar definitivamente** a un usuario (CAM-24), confirmando con su correo.

Criterios de aceptación y dónde se cumplen:

| Criterio | Dónde |
|---|---|
| La autenticación se restringe a correos con dominio `@ucen.cl` | `utils/institutionalEmail.ts` (`validateInstitutionalEmail`), usado al autorizar, en la carga masiva y en el login; el backend lo vuelve a validar |
| El correo debe estar registrado previamente en la whitelist | El backend: `GET /api/auth/yo/` responde 403 a un correo que no está o está revocado (HU-08) |
| El acceso se parametriza por perfiles institucionales | `models/whitelist.ts` (`WHITELIST_ROLES = ['student', 'teacher', 'admin']`) y `RoleSelector` |
| El administrador puede hacer cargas masivas y revocar accesos de inmediato | `UploadModal` + `useBulkUpload` + `whitelistService.importEntries`; `RevokeAccessModal` + `whitelistService.revokeAccess` |
| Eliminar definitivamente, con más pasos de confirmación (CAM-24) | `DeleteAccessModal` + `whitelistService.deleteEntry` |
| Persistencia real y segura | `services/whitelistService.ts` contra la API de Django (`/api/usuarios/`, solo administradores) |

---

### Ubicación en el código

```text
src/
├── models/
│   └── whitelist.ts                 # Tipos, perfiles ('student' | 'teacher' | 'admin'), estados y métricas
├── services/
│   ├── apiClient.ts                 # Peticiones a la API de Django con el token de la sesión
│   ├── whitelistService.ts          # Whitelist contra /usuarios/ (traduce los campos del backend)
│   └── whitelistService.test.ts     # Pruebas con fetch simulado
├── utils/
│   └── institutionalEmail.ts        # Normaliza y valida correos @ucen.cl (compartido con RF-08)
├── components/
│   └── Modal.tsx                    # Diálogos modales globales (renderizados en portal sobre <body>)
├── layouts/
│   └── AdminLayout.tsx              # Cabecera con usuario activo y menú lateral de navegación
└── views/
    └── admin-whitelist/
        ├── WhiteListView.tsx                # Vista principal del panel
        ├── hooks/
        │   ├── useWhitelist.ts              # Consulta, filtros reactivos, resumen, altas y revocaciones
        │   └── useBulkUpload.ts             # Lectura de archivo/texto y vista previa de carga masiva
        └── components/
            ├── WhitelistStats.tsx           # 5 tarjetas de resumen con indicadores de carga
            ├── FilterBar.tsx                # Búsqueda textual y selectores de estado y perfil
            ├── WhitelistTable.tsx           # Tabla responsiva (tarjetas en móvil) con acciones
            ├── ActionNotice.tsx             # Toast fijo con el resultado de cada acción
            ├── AddEmailModal.tsx            # Formulario modal de alta individual
            ├── UploadModal.tsx              # Modal de carga masiva con bloqueo preventivo ante errores
            ├── RevokeAccessModal.tsx        # Confirmación de revocación
            ├── DeleteAccessModal.tsx        # Eliminación definitiva: advertencia y correo escrito
            ├── DeleteAccessModal.test.tsx   # Pruebas de la confirmación
            ├── RoleSelector.tsx             # Selector de perfil con iconos semánticos
            └── fieldStyles.ts               # Clases visuales compartidas
```

---

## Funcionalidades

### Resumen de métricas

Cinco tarjetas en la parte superior (adaptables desde 2 columnas en móvil hasta 5 columnas en escritorio `xl:grid-cols-5`):

| Tarjeta | Icono | Qué cuenta |
|---|---|---|
| Accesos activos | `CheckCircle2` | Total de correos con estado activo sobre el total registrado |
| Estudiantes | `GraduationCap` | Estudiantes con acceso **activo** |
| Profesores guía | `Presentation` | Profesores guía con acceso **activo** |
| Administradores | `ShieldCheck` | Administradores con acceso **activo** |
| Accesos revocados | `UserX` | Correos con acceso revocado (pueden reactivarse) |

### Búsqueda y filtros

- **Buscar correo:** Búsqueda en tiempo real por coincidencia parcial, insensible a mayúsculas.
- **Estado:** Todos, Activos o Revocados.
- **Perfil:** Todos, Estudiantes, Profesores guía o Administradores.
- Contador dinámico: Muestra cuántos correos coinciden con los criterios aplicados y botón para **Limpiar filtros**.

### Tabla y gestión de accesos

Columnas: **Correo**, **Perfil**, **Estado**, **Autorizado el** y **Acciones**.
- En escritorio se renderiza como tabla de alta densidad; en móvil cambia automáticamente a vista de tarjetas accesibles.
- Cada rol cuenta con su distintivo visual e icono institucional (`ShieldCheck` para Admin, `Presentation` para Docente, `GraduationCap` para Estudiante).
- **Revocación:** Solicita confirmación modal. El cambio se guarda de inmediato en la API: desde ese momento el backend rechaza cada petición de ese correo, y su sesión se cierra como máximo en un minuto o al volver a la pestaña. Conserva su información.
- **Restablecimiento:** Acción en un clic que vuelve el estado a activo. Si la cuenta aún no tenía contraseña, el backend le vuelve a enviar la invitación.
- **Invitación pendiente:** un correo activo que aún no crea su contraseña (`cuenta_activada: false`) muestra "Invitación pendiente" bajo su estado y el botón **Reenviar invitación** (`POST /usuarios/<id>/invitar/`), sin confirmación. Si la cuenta ya la creó (`409`) se quita la marca; si el correo no sale (`503`) se muestra el mensaje del servidor. La tarjeta **Invitaciones pendientes** del resumen las cuenta.
- Mientras una acción está en curso, solo su botón muestra la carga y los demás de la fila se desactivan.
- **Espera después de enviar una invitación:** cada invitación gasta un correo del cupo diario de Brevo (300 en el plan gratuito) y el backend no guarda cuándo se envió la última. Por eso, cuando una invitación sale (reenvío, o automática al autorizar o restablecer), el botón de esa fila dice **Invitación enviada** y queda desactivado 1 minuto (`INVITATION_COOLDOWN_MS`); un doble clic envía un solo correo. Si el correo no salió (`503`), no hay espera. La espera vive en la página: al recargar se pierde.
- **Avisos (toast):** el resultado de cada acción aparece fijo abajo de la pantalla (a la derecha en escritorio, a todo el ancho en celular), así se ve aunque la tabla esté desplazada. Los de éxito se ocultan solos a los 6 segundos (el tiempo se pausa con el cursor o el foco encima); los errores quedan hasta cerrarlos con la X.
- **Eliminación definitiva (CAM-24):** botón **Eliminar** en cada fila. Abre `DeleteAccessModal`, que:
  1. Advierte que no se puede deshacer y que el backend borra en cascada su cuenta, sus intentos del marco teórico, sus reflexiones (con la retroalimentación) y sus notas. Las innovaciones que publicó se conservan, sin autor.
  2. Recomienda **Revocar** si solo se quiere impedir el ingreso, porque deja registro.
  3. Pide escribir el correo exacto: el botón de confirmar queda desactivado hasta que coincida (sin importar mayúsculas ni espacios).

  El administrador no puede eliminar su propia cuenta. Si otro administrador ya lo había eliminado, se avisa y se quita de la lista.

### Autorización individual y Carga masiva

- **Alta individual:** Valida formato institucional `@ucen.cl`. Si el correo ya existía como revocado, lo reactiva con el perfil seleccionado. El backend crea su cuenta **sin contraseña** y le envía solo una invitación por correo para crearla (CAM-05). Si la invitación no sale, el correo igual queda autorizado y el aviso lo dice; se reenvía con **Reenviar invitación**. En la carga masiva, el aviso cuenta cuántas no salieron.
- **Carga masiva (CSV/TXT o texto copiado):**
  1. Selección de perfil de destino.
  2. Carga de archivo o pegado directo con opción de descargar la plantilla oficial (`plantilla-whitelist.csv`).
  3. Vista previa exhaustiva línea por línea clasificando cada entrada (`new`, `reactivate`, `existing`, `duplicate`, `invalid-format`, `invalid-domain`).
  4. **Bloqueo preventivo:** Si existe una sola línea con error de formato o dominio externo, el botón de importación se desactiva y se detalla el listado de líneas erróneas para que el administrador las corrija.

---

## Datos: API de Django (`/api/usuarios/`)

La whitelist vive en el backend (`UsuarioAutorizado` en `reflexIA_BackEnd`). Solo el rol `admin` puede leerla y modificarla; el backend aplica los permisos.

| Acción | Petición |
|---|---|
| Listar | `GET /usuarios/` (el frontend la ordena de la más reciente a la más antigua) |
| Autorizar | `POST /usuarios/` con `{ correo, rol }`. Si responde 400 en `correo` (ya existe), se busca en la lista: activo → aviso; revocado → se reactiva |
| Carga masiva | Un `GET` y luego un `POST` o `PATCH` por correo, de a 5 a la vez. Si uno falla, los anteriores quedan guardados y la lista se recarga |
| Revocar / restablecer | `PATCH /usuarios/<id>/` con `estado` y `fecha_revocacion` |
| Eliminar definitivamente | `DELETE /usuarios/<id>/` (responde 204) |
| Reenviar invitación | `POST /usuarios/<id>/invitar/`. `409` si la cuenta ya creó su contraseña o el correo está revocado; `503` si el correo no salió |

`POST` y `PATCH` responden también `invitacion`: `{ "enviada": true }`, el error con `"enviada": false`, o `null` si no invitaban a nadie. Cada registro trae `cuenta_activada`.

### Registro que devuelve la API

```json
{
  "id": 4,
  "correo": "usuario@ucen.cl",
  "nombre": "",
  "rol": "student",
  "estado": "active",
  "fecha_registro": "2026-11-29T01:11:59.942723-03:00",
  "fecha_revocacion": null
}
```

`whitelistService` lo traduce a `WhitelistEntry`: `correo` → `email`, `rol` → `role`, `estado` → `status`, `fecha_registro` → `addedAt`, `fecha_revocacion` → `revokedAt`, y el `id` numérico pasa a texto.

Los errores de la API llegan en el formato `{ error, mensaje, campos }`; el hook muestra el mensaje del campo o el general. Un 404 se traduce a `not-found`.

El panel docente (`/docente`) no usa `/usuarios/`, que es solo para el administrador: lee `/estudiantes/`.

---

## Integración con HU-08 (Inicio de Sesión)

La whitelist es la fuente de verdad de la autorización. Desde DEC-16 vive en la API de Django (`UsuarioAutorizado` en `reflexIA_BackEnd`):
1. El usuario ingresa sus credenciales en `/iniciar-sesion`.
2. `POST /api/auth/token/` valida usuario y contraseña y entrega un token.
3. `GET /api/auth/yo/` comprueba la whitelist:
   - Si el correo no figura o está revocado → la API responde 403 y se deniega el acceso.
   - Si figura activo → devuelve su rol y se redirige a `/estudiante`, `/docente` o `/admin`.
4. La sesión vuelve a consultar la API cada minuto y al volver a la pestaña; además, la API rechaza cada petición de un correo revocado.

Desde F-3, la vista de administración (`/admin/whitelist`) trabaja contra `/api/usuarios/`. El primer administrador se crea en `/admin/` del backend ([`whitelist.md`](../configuracion/whitelist.md)).
