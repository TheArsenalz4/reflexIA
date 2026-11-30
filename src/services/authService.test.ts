/**
 * Pruebas del inicio de sesión contra la API de Django (HU-08).
 *
 * `fetch` y `localStorage` se reemplazan por versiones en memoria, así las
 * pruebas no necesitan navegador ni el backend encendido.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { restoreSession, signInUser, signOutUser } from './authService';
import { getCurrentUser, getToken, setToken } from './session';

const storage = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => storage.set(key, value),
  removeItem: (key: string) => storage.delete(key),
});

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

// La dirección de la API es obligatoria (apiClient.getApiBaseUrl).
vi.stubEnv('VITE_API_URL', 'http://api.test/api');

/** Respuesta de la API con el código y el contenido indicados. */
function reply(status: number, body: unknown) {
  return { ok: status < 400, status, json: async () => body };
}

const ME = { correo: 'Ana@ucen.cl', nombre: 'Ana', rol: 'student' };

beforeEach(async () => {
  // Cerrar sesión ahora avisa al servidor: se espera antes de limpiar el mock.
  await signOutUser();
  fetchMock.mockReset();
});

describe('signInUser', () => {
  it('guarda el token y devuelve el usuario con su rol', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, { token: 'abc' })).mockResolvedValueOnce(reply(200, ME));

    const session = await signInUser(' Ana@ucen.cl ', 'clave');

    expect(session).toEqual({ user: { uid: 'ana@ucen.cl', email: 'ana@ucen.cl', name: 'Ana' }, role: 'student' });
    expect(getToken()).toBe('abc');
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Token abc');
  });

  it('rechaza un correo que no es institucional sin llamar a la API', async () => {
    await expect(signInUser('ana@gmail.com', 'clave')).rejects.toMatchObject({ code: 'invalid-email' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('informa credenciales incorrectas', async () => {
    fetchMock.mockResolvedValueOnce(reply(400, { error: 'validacion' }));
    await expect(signInUser('ana@ucen.cl', 'mala')).rejects.toMatchObject({ code: 'invalid-credentials' });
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
