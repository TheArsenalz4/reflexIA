/**
 * Pruebas del inicio de sesión contra la API de Django (HU-08).
 *
 * `fetch` se reemplaza por una función simulada, así las pruebas no
 * necesitan el backend encendido. `localStorage` es el de jsdom, que Jest
 * entrega como si fuera el del navegador.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { NAME_REQUIRED_MESSAGE, restoreSession, signInUser, signOutUser, updateUserName } from './authService';
import { getCurrentUser, getToken, setToken } from './session';

// jsdom no trae fetch: se reemplaza por una función que cada prueba programa.
const fetchMock = jest.fn<(...args: any[]) => Promise<unknown>>();
globalThis.fetch = fetchMock as unknown as typeof fetch;

// La dirección de la API es obligatoria (apiClient.getApiBaseUrl).
// En las pruebas, config/env lee process.env (config/env.jest.ts).
process.env.VITE_API_URL = 'http://api.test/api';

/** Respuesta de la API con el código y el contenido indicados. */
function reply(status: number, body: unknown) {
  return { ok: status < 400, status, json: async () => body };
}

const ME = { id: 7, correo: 'Ana@ucen.cl', nombre: 'Ana', rol: 'student' };

beforeEach(async () => {
  // Cerrar sesión ahora avisa al servidor: se espera antes de limpiar el mock.
  await signOutUser();
  fetchMock.mockReset();
  localStorage.clear();
});

describe('signInUser', () => {
  it('guarda el token y devuelve el usuario con su rol', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, { token: 'abc' })).mockResolvedValueOnce(reply(200, ME));

    const session = await signInUser(' Ana@ucen.cl ', 'clave');

    expect(session).toEqual({ user: { uid: 'ana@ucen.cl', id: 7, email: 'ana@ucen.cl', name: 'Ana' }, role: 'student' });
    expect(getToken()).toBe('abc');
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Token abc');
  });

  it('rechaza un correo que no es institucional sin llamar a la API', async () => {
    await expect(signInUser('ana@gmail.com', 'clave')).rejects.toMatchObject({ code: 'invalid-email' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('informa credenciales incorrectas con los intentos que quedan', async () => {
    const mensaje = 'Usuario o contraseña incorrectos. Te quedan 3 intentos antes de que tu cuenta se bloquee por 6 minutos.';
    fetchMock.mockResolvedValueOnce(reply(400, { error: 'validacion', mensaje, campos: {} }));
    await expect(signInUser('ana@ucen.cl', 'mala')).rejects.toMatchObject({
      code: 'invalid-credentials',
      detail: mensaje,
    });
  });

  it('informa que la cuenta está bloqueada (429) en vez de un problema de conexión', async () => {
    const mensaje = 'Demasiados intentos fallidos: tu cuenta está bloqueada. Vuelve a intentarlo en 6 minutos.';
    fetchMock.mockResolvedValueOnce(reply(429, { error: 'cuenta_bloqueada', mensaje, campos: {} }));
    await expect(signInUser('ana@ucen.cl', 'clave')).rejects.toMatchObject({ code: 'locked', detail: mensaje });
    expect(getToken()).toBeNull();
  });

  it('no deja token si el correo no está en la whitelist', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, { token: 'abc' })).mockResolvedValueOnce(reply(403, {}));
    await expect(signInUser('ana@ucen.cl', 'clave')).rejects.toMatchObject({ code: 'unauthorized' });
    expect(getToken()).toBeNull();
  });

  it('no deja entrar a una cuenta sin rol', async () => {
    fetchMock
      .mockResolvedValueOnce(reply(200, { token: 'abc' }))
      .mockResolvedValueOnce(reply(200, { ...ME, rol: null }));
    await expect(signInUser('ana@ucen.cl', 'clave')).rejects.toMatchObject({ code: 'unauthorized' });
    expect(getToken()).toBeNull();
  });

  it('informa que el servidor no está disponible', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('sin red'));
    await expect(signInUser('ana@ucen.cl', 'clave')).rejects.toMatchObject({ code: 'unavailable' });
  });
});

describe('restoreSession', () => {
  it('no consulta la API si no hay token', async () => {
    await expect(restoreSession()).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('cierra la sesión si el token ya no sirve', async () => {
    setToken('viejo');
    fetchMock.mockResolvedValueOnce(reply(401, {}));
    await expect(restoreSession()).resolves.toBeNull();
    expect(getToken()).toBeNull();
    expect(getCurrentUser()).toBeNull();
  });

  it('conserva el token si el servidor no responde', async () => {
    setToken('abc');
    fetchMock.mockRejectedValueOnce(new TypeError('sin red'));
    await expect(restoreSession()).rejects.toMatchObject({ code: 'unavailable' });
    expect(getToken()).toBe('abc');
  });
});

describe('updateUserName', () => {
  it('envía el nombre recortado con PATCH y actualiza el usuario de la sesión', async () => {
    setToken('abc');
    fetchMock.mockResolvedValueOnce(reply(200, { ...ME, nombre: 'Ana Pérez' }));

    const user = await updateUserName('  Ana Pérez  ');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://api.test/api/auth/yo/');
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body)).toEqual({ nombre: 'Ana Pérez' });
    expect(user).toEqual({ uid: 'ana@ucen.cl', id: 7, email: 'ana@ucen.cl', name: 'Ana Pérez' });
    expect(getCurrentUser()).toEqual(user);
  });

  it('un nombre vacío se rechaza sin llamar a la API', async () => {
    await expect(updateUserName('   ')).rejects.toMatchObject({
      code: 'invalid-name',
      message: NAME_REQUIRED_MESSAGE,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('muestra el motivo del servidor cuando rechaza el nombre', async () => {
    setToken('abc');
    fetchMock.mockResolvedValueOnce(
      reply(400, { error: 'validacion', mensaje: 'Revisa los datos.', campos: { nombre: ['El nombre es demasiado corto.'] } }),
    );

    await expect(updateUserName('A')).rejects.toMatchObject({
      code: 'invalid-name',
      message: 'El nombre es demasiado corto.',
    });
  });

  it('sin conexión da unavailable', async () => {
    setToken('abc');
    fetchMock.mockRejectedValueOnce(new TypeError('sin red'));

    await expect(updateUserName('Ana Pérez')).rejects.toMatchObject({ code: 'unavailable' });
  });
});
