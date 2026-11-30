/**
 * Pruebas del cliente de la API (F-1).
 *
 * `fetch` se reemplaza por una función simulada: las pruebas revisan qué
 * petición arma el cliente y cómo interpreta cada respuesta, sin depender
 * del backend. La dirección de la API se define en `process.env`, que es lo
 * que lee `config/env` durante las pruebas (`config/env.jest.ts`).
 */

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ApiError, MISSING_API_URL_MESSAGE, apiRequest, getApiBaseUrl } from './apiClient';
import { clearSession, getToken, onSessionEnd, setToken } from './session';

const fetchMock = jest.fn<(...args: any[]) => Promise<unknown>>();
globalThis.fetch = fetchMock as unknown as typeof fetch;

/** Respuesta de la API con el código y el contenido indicados. */
function reply(status: number, body?: unknown) {
  return { ok: status < 400, status, json: async () => body };
}

/** URL y opciones con que se llamó a fetch la última vez. */
function lastCall(): { url: string; init: RequestInit & { headers: Record<string, string> } } {
  const [url, init] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1];
  return { url, init };
}

beforeEach(() => {
  process.env.VITE_API_URL = 'http://api.test/api';
  fetchMock.mockReset();
  clearSession();
});

afterEach(() => {
  delete process.env.VITE_API_URL;
});

describe('getApiBaseUrl: la dirección sale solo de VITE_API_URL', () => {
  it('usa la variable de entorno sin la barra final', () => {
    process.env.VITE_API_URL = 'https://reflexia.onrender.com/api/';

    expect(getApiBaseUrl()).toBe('https://reflexia.onrender.com/api');
  });

  it('si falta, avisa con un error que explica cómo configurarla', () => {
    delete process.env.VITE_API_URL;

    expect(() => getApiBaseUrl()).toThrow(MISSING_API_URL_MESSAGE);
  });

  it('si falta, apiRequest no intenta conectarse', async () => {
    process.env.VITE_API_URL = '   ';

    await expect(apiRequest('/talleres/')).rejects.toMatchObject({ status: 0, code: 'configuracion' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('apiRequest: cómo arma la petición', () => {
  it('une la dirección base con la ruta y pide JSON', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, []));

    await apiRequest('/talleres/');

    const { url, init } = lastCall();
    expect(url).toBe('http://api.test/api/talleres/');
    expect(init.method).toBe('GET');
    expect(init.headers.Accept).toBe('application/json');
  });

  it('agrega el token de la sesión en el encabezado Authorization', async () => {
    setToken('abc123');
    fetchMock.mockResolvedValueOnce(reply(200, {}));

    await apiRequest('/auth/yo/');

    expect(lastCall().init.headers.Authorization).toBe('Token abc123');
  });

  it('no envía el token cuando auth es false (inicio de sesión)', async () => {
    setToken('abc123');
    fetchMock.mockResolvedValueOnce(reply(200, { token: 'nuevo' }));

    await apiRequest('/auth/token/', { method: 'POST', body: { username: 'a', password: 'b' }, auth: false });

    expect(lastCall().init.headers.Authorization).toBeUndefined();
  });

  it('usa el token explícito aunque la sesión local ya no tenga uno', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, { mensaje: 'Sesión cerrada.' }));

    await apiRequest('/auth/salir/', { method: 'POST', token: 'viejo' });

    expect(lastCall().init.headers.Authorization).toBe('Token viejo');
  });

  it('envía el cuerpo como JSON con su Content-Type', async () => {
    fetchMock.mockResolvedValueOnce(reply(201, { id: 1 }));

    await apiRequest('/usuarios/', { method: 'POST', body: { correo: 'ana@ucen.cl' } });

    const { init } = lastCall();
    expect(init.method).toBe('POST');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.body).toBe(JSON.stringify({ correo: 'ana@ucen.cl' }));
  });
});

describe('apiRequest: cómo interpreta la respuesta', () => {
  it('devuelve el JSON de una respuesta exitosa', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, [{ id: 1, numero: 1 }]));

    await expect(apiRequest('/talleres/')).resolves.toEqual([{ id: 1, numero: 1 }]);
  });

  it('devuelve null en un 204 sin leer el cuerpo', async () => {
    const json = jest.fn();
    fetchMock.mockResolvedValueOnce({ ok: true, status: 204, json });

    await expect(apiRequest('/usuarios/1/', { method: 'DELETE' })).resolves.toBeNull();
    expect(json).not.toHaveBeenCalled();
  });

  it('convierte el formato de error del backend en ApiError', async () => {
    fetchMock.mockResolvedValueOnce(
      reply(400, {
        error: 'validacion',
        mensaje: 'Revisa los datos enviados: hay campos con errores.',
        campos: { correo: ['Solo se permiten correos institucionales @ucen.cl.'] },
      }),
    );

    const error = await apiRequest('/usuarios/', { method: 'POST', body: {} }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: 'validacion',
      message: 'Revisa los datos enviados: hay campos con errores.',
      fields: { correo: ['Solo se permiten correos institucionales @ucen.cl.'] },
    });
  });

  it('da un mensaje general si el error no trae el formato del backend', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 502, json: async () => { throw new SyntaxError(); } });

    await expect(apiRequest('/talleres/')).rejects.toMatchObject({
      status: 502,
      code: 'error_servidor',
      message: 'El servidor no pudo completar la solicitud.',
    });
  });

  it('informa sin_conexion si el servidor no responde', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(apiRequest('/talleres/')).rejects.toMatchObject({ status: 0, code: 'sin_conexion' });
  });
});

describe('apiRequest: un 401 cierra la sesión', () => {
  it('borra la sesión y avisa que venció si la API responde sesion_vencida', async () => {
    setToken('vencido');
    const onEnd = jest.fn();
    const stop = onSessionEnd(onEnd);
    fetchMock.mockResolvedValueOnce(reply(401, { error: 'sesion_vencida', mensaje: 'Tu sesión venció.' }));

    await expect(apiRequest('/auth/yo/')).rejects.toMatchObject({ status: 401, code: 'sesion_vencida' });

    expect(getToken()).toBeNull();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith('expired');
    stop();
  });

  it('con otro 401 (token inválido) cierra la sesión sin decir que venció', async () => {
    setToken('inventado');
    const onEnd = jest.fn();
    const stop = onSessionEnd(onEnd);
    fetchMock.mockResolvedValueOnce(reply(401, { error: 'credenciales_invalidas', mensaje: 'Token inválido.' }));

    await expect(apiRequest('/auth/yo/')).rejects.toMatchObject({ status: 401 });

    expect(getToken()).toBeNull();
    expect(onEnd).toHaveBeenCalledWith('closed');
    stop();
  });

  it('no cierra una sesión nueva por la respuesta atrasada de un token anterior', async () => {
    setToken('anterior');
    let answer!: (value: unknown) => void;
    fetchMock.mockReturnValueOnce(new Promise((resolve) => { answer = resolve; }));

    const pending = apiRequest('/auth/yo/');
    setToken('nuevo'); // Se inició otra sesión mientras la petición seguía en curso.
    answer(reply(401, { error: 'credenciales_invalidas' }));

    await expect(pending).rejects.toMatchObject({ status: 401 });
    expect(getToken()).toBe('nuevo');
  });
});
