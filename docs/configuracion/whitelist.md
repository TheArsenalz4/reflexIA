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

Para entrar se necesitan **dos registros**, ambos en `/admin/` del backend
(con el superusuario de Django):

1. **Usuarios autorizados:** el correo, su rol y estado `Activo`. Es la whitelist.
2. **Usuarios** (de Django): una cuenta cuyo **nombre de usuario** sea el mismo
   correo, en minúsculas, con una contraseña.

Autorizar un correo no crea su cuenta todavía (tarea B-4 del backend). Un
superusuario que no esté en la whitelist no tiene rol y no puede entrar a la
aplicación.

## Credenciales

Las contraseñas **no se guardan en este archivo, el código fuente ni Git**:

- Asigna una contraseña única y aleatoria; no reutilices contraseñas personales
  o institucionales.
- Entrégala al titular por un canal seguro.

## Comprobación

1. Inicia sesión en la aplicación con `admin@ucen.cl`: debe llevarte a `/admin/whitelist`.
2. Comprueba que el estudiante y el profesor guía entran a su área.
3. Revoca a un usuario en **Usuarios autorizados** y comprueba que pierde el
   acceso (como máximo en un minuto, o al volver a la pestaña).

La vista `/admin/whitelist` de la aplicación todavía lee Cloud Firestore y no
funciona hasta conectarla a la API (tarea F-3). Mientras tanto, la whitelist se
administra en `/admin/` del backend. Cuando F-3 esté lista, **Autorizar correo**
y **Carga masiva** volverán a funcionar desde la aplicación.
