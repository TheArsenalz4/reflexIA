/**
 * Pruebas de las contraseñas por correo contra la API de Django (HU-08).
 *
 * `fetch` se reemplaza por una función simulada, así las pruebas revisan qué
 * se envía a cada ruta y cómo se traducen las respuestas, sin el backend.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  changePassword,
  createPassword,
  PASSWORD_INVALID_LINK_MESSAGE,
  PASSWORD_UNAVAILABLE_MESSAGE,
  requestPasswordReset,
} from './passwordService';
import { clearSession, getToken, setToken } from './session';

type Init = { method: string; body?: string; headers: Record<string, string> };

const fetchMock = jest.fn<(url: string, init: Init) => Promise<unknown>>();
globalThis.fetch = fetchMock as unknown as typeof fetch;

/** Respuesta de la API con el código y el contenido indicados. */
function reply(status: number, body: unknown) {
  return { ok: status < 400, status, json: async () => body };
}

/** Error de la API con el formato uniforme del backend (docs/errores.md). */
function apiError(error: string, mensaje: string, campos: Record<string, string[]> = {}) {
  return { error, mensaje, campos };
}

/** Ruta, método y cuerpo de la petición número `index`. */
function request(index = 0) {
  const [url, init] = fetchMock.mock.calls[index];
  return {
    path: url.replace('http://api.test/api', ''),
    method: init.method,
    body: JSON.parse(init.body ?? 'null'),
    headers: init.headers,
  };
}

beforeEach(() => {
  process.env.VITE_API_URL = 'http://api.test/api';
  fetchMock.mockReset();
  clearSession();
});

describe('createPassword', () => {
  it('envía el uid, el token y la contraseña sin sesión y devuelve el mensaje', async () => {
    const mensaje = 'Tu contraseña quedó guardada. Ya puedes iniciar sesión con tu correo.';
    fetchMock.mockResolvedValueOnce(reply(200, { mensaje }));
    setToken('otra-sesion');

    await expect(createPassword('MQ', 'abc-123', ' clave segura ')).resolves.toBe(mensaje);

    const sent = request();
    expect(sent).toMatchObject({ path: '/auth/crear-contrasena/', method: 'POST' });
    // La contraseña no se recorta y no se envía el token de una sesión abierta.
    expect(sent.body).toEqual({ uid: 'MQ', token: 'abc-123', password: ' clave segura ' });
    expect(sent.headers.Authorization).toBeUndefined();
  });

  it('un enlace sin uid o sin token es inválido sin llamar a la API', async () => {
    await expect(createPassword('', 'abc', 'clave')).rejects.toMatchObject({
      code: 'invalid-link',
      message: PASSWORD_INVALID_LINK_MESSAGE,
    });
    await expect(createPassword('MQ', '  ', 'clave')).rejects.toMatchObject({ code: 'invalid-link' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('un enlace usado o vencido da invalid-link con el mensaje del servidor', async () => {
    const mensaje = 'El enlace no es válido, ya se usó o venció.';
    fetchMock.mockResolvedValueOnce(reply(400, apiError('enlace_invalido', mensaje)));

    await expect(createPassword('MQ', 'viejo', 'clave')).rejects.toMatchObject({
      code: 'invalid-link',
      message: mensaje,
    });
  });

  it('una contraseña rechazada trae cada motivo del servidor', async () => {
    const motivos = ['La contraseña es demasiado corta.', 'La contraseña es demasiado común.'];
    fetchMock.mockResolvedValueOnce(reply(400, apiError('validacion', 'Revisa los datos.', { password: motivos })));

    await expect(createPassword('MQ', 'abc', '1234')).rejects.toMatchObject({
      code: 'invalid-password',
      reasons: motivos,
    });
  });

  it('sin conexión da unavailable', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(createPassword('MQ', 'abc', 'clave')).rejects.toMatchObject({
      code: 'unavailable',
      message: PASSWORD_UNAVAILABLE_MESSAGE,
    });
  });
});

describe('requestPasswordReset', () => {
  it('envía el correo normalizado y devuelve siempre el mensaje del servidor', async () => {
    const mensaje = 'Si el correo está autorizado en ReflexIA, te enviamos un enlace.';
    fetchMock.mockResolvedValueOnce(reply(200, { mensaje }));

    await expect(requestPasswordReset(' Ana@UCEN.cl ')).resolves.toBe(mensaje);
    expect(request()).toMatchObject({ path: '/auth/recuperar/', method: 'POST', body: { correo: 'ana@ucen.cl' } });
  });

  it('rechaza un correo que no es @ucen.cl sin llamar a la API', async () => {
    await expect(requestPasswordReset('ana@gmail.com')).rejects.toMatchObject({ code: 'invalid-email' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('demasiados pedidos (429) da too-many-requests con los minutos de espera', async () => {
    const mensaje = 'Pediste demasiados enlaces. Vuelve a intentarlo en 20 minutos.';
    fetchMock.mockResolvedValueOnce(reply(429, apiError('demasiadas_peticiones', mensaje)));

    await expect(requestPasswordReset('ana@ucen.cl')).rejects.toMatchObject({
      code: 'too-many-requests',
      message: mensaje,
    });
  });

  it('un error del servidor da unavailable', async () => {
    fetchMock.mockResolvedValueOnce(reply(500, apiError('error_servidor', 'Error inesperado.')));

    await expect(requestPasswordReset('ana@ucen.cl')).rejects.toMatchObject({ code: 'unavailable' });
  });
});

describe('changePassword', () => {
  it('envía ambas contraseñas con la sesión y guarda el token nuevo', async () => {
    setToken('token-viejo');
    fetchMock.mockResolvedValueOnce(
      reply(200, { mensaje: 'Tu contraseña cambió.', token: 'token-nuevo', vence: '2026-12-06T18:00:00-03:00' }),
    );

    await expect(changePassword('actual', 'nueva segura')).resolves.toBe('Tu contraseña cambió.');

    const sent = request();
    expect(sent).toMatchObject({ path: '/auth/cambiar-contrasena/', method: 'POST' });
    expect(sent.body).toEqual({ password_actual: 'actual', password_nueva: 'nueva segura' });
    expect(sent.headers.Authorization).toBe('Token token-viejo');
    expect(getToken()).toBe('token-nuevo');
  });

  it('una contraseña actual incorrecta da wrong-current-password y conserva el token', async () => {
    setToken('token-viejo');
    fetchMock.mockResolvedValueOnce(
      reply(400, apiError('validacion', 'Revisa los datos.', { password_actual: ['La contraseña actual no es correcta.'] })),
    );

    await expect(changePassword('mala', 'nueva segura')).rejects.toMatchObject({
      code: 'wrong-current-password',
      message: 'La contraseña actual no es correcta.',
    });
    expect(getToken()).toBe('token-viejo');
  });

  it('una contraseña nueva rechazada trae los motivos de password_nueva', async () => {
    setToken('token-viejo');
    const motivos = ['La contraseña es demasiado parecida al correo.'];
    fetchMock.mockResolvedValueOnce(
      reply(400, apiError('validacion', 'Revisa los datos.', { password_nueva: motivos })),
    );

    await expect(changePassword('actual', 'ana-ucen')).rejects.toMatchObject({
      code: 'invalid-password',
      reasons: motivos,
    });
  });
});
