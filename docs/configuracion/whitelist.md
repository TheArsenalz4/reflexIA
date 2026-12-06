# Whitelist inicial de ReflexIA

Esta guía define los registros base para habilitar un usuario por rol en una
instalación de demostración. **No crea cuentas ni representa usuarios ya
provisionados.** Los correos son ejemplos; antes de utilizarlos, el equipo debe
confirmar que son cuentas institucionales controladas y autorizadas. En
producción, reemplázalos por los correos reales aprobados.

La whitelist y las cuentas viven en el backend de Django
([reflexIA_BackEnd](https://github.com/jimm-96/reflexIA_BackEnd)), en MySQL.
El proyecto ya no usa Firebase para iniciar sesión.

## Usuarios base

| Usuario de referencia | Correo de ejemplo | Rol | Acceso |
|---|---|---|---|
| Estudiante | `alumno@ucen.cl` | `student` | `/estudiante` |
| Profesor guía | `docente@ucen.cl` | `teacher` | `/docente` |
| Administrador | `admin@ucen.cl` | `admin` | `/admin/whitelist` |

Los tres correos cumplen el dominio `@ucen.cl` exigido por RNF-02.

## Alta de cada usuario

Para entrar se necesitan **dos registros**:

1. **Usuario autorizado** (la whitelist): el correo, su rol y estado `Activo`.
   Se crea desde la aplicación (`/admin/whitelist`, **Autorizar correo** o
   **Carga masiva**) o en `/admin/` del backend → **Usuarios autorizados**.
2. **Cuenta de Django**, con el correo en minúsculas como nombre de usuario. El
   backend la crea sola al autorizar el correo (tarea B-4), **sin contraseña**,
   y le envía una invitación por correo para que la persona la cree en
   `/crear-contrasena` (CAM-05). Si no llega, se reenvía desde la whitelist con
   **Reenviar invitación**.

El primer administrador se crea en `/admin/` del backend, porque la aplicación
exige haber iniciado sesión como administrador. Un superusuario que no esté en
la whitelist no tiene rol y no puede entrar a la aplicación.

## Credenciales

Cada persona crea su propia contraseña con el enlace del correo, así que nadie
más la conoce. Las contraseñas **no se guardan en este archivo, el código
fuente ni Git**.

Solo el primer administrador (o una cuenta de prueba sin correo real) necesita
una contraseña puesta a mano en `/admin/` → **Usuarios**: que sea única y
aleatoria, y entrégala por un canal seguro.

## Comprobación

1. Inicia sesión en la aplicación con `admin@ucen.cl`: debe llevarte a `/admin/whitelist`.
2. Comprueba que el estudiante y el profesor guía entran a su área.
3. Desde `/admin/whitelist`, revoca a un usuario y comprueba que pierde el
   acceso (como máximo en un minuto, o al volver a la pestaña).
