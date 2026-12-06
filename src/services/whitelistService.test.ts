/**
 * Pruebas de la whitelist contra la API de Django (F-3, HU-01).
 *
 * `fetch` se reemplaza por una función simulada que responde según el
 * método y la ruta, así las pruebas revisan qué peticiones se envían a
 * `/usuarios/` y cómo se traducen los campos del backend, sin el servidor.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { whitelistService } from './whitelistService';

type Init = { method: string; body?: string };
type Handler = (url: string, init: Init) => { status: number; body?: unknown };

const fetchMock = jest.fn<(url: string, init: Init) => Promise<unknown>>();
globalThis.fetch = fetchMock as unknown as typeof fetch;

/** Programa las respuestas de la API para la prueba actual. */
function api(handler: Handler) {
  fetchMock.mockImplementation(async (url, init) => {
    const { status, body } = handler(url.replace('http://api.test/api', ''), init);
    return { ok: status < 400, status, json: async () => body };
  });
}

/** Peticiones enviadas, como "MÉTODO ruta". */
function requests(): string[] {
  return fetchMock.mock.calls.map(([url, init]) => `${init.method} ${url.replace('http://api.test/api', '')}`);
}

/** Cuerpo JSON de la petición número `index`. */
function bodyOf(index: number): unknown {
  return JSON.parse(fetchMock.mock.calls[index][1].body ?? 'null');
}

/** Registro de `/usuarios/` con los nombres del backend. */
function apiUser(id: number, correo: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    correo,
    nombre: '',
    rol: 'student',
    estado: 'active',
    fecha_registro: '2026-11-01T10:00:00Z',
    fecha_revocacion: null,
    ...extra,
  };
}

const DUPLICATE = {
  error: 'validacion',
  mensaje: 'Revisa los datos enviados: hay campos con errores.',
  campos: { correo: ['Este correo ya está autorizado.'] },
};

beforeEach(() => {
  process.env.VITE_API_URL = 'http://api.test/api';
  fetchMock.mockReset();
});

describe('fetchEntries', () => {
  it('traduce los campos del backend y ordena del más reciente al más antiguo', async () => {
    api(() => ({
      status: 200,
      body: [
        apiUser(1, 'ana@ucen.cl', { fecha_registro: '2026-10-01T10:00:00Z' }),
        apiUser(2, 'beto@ucen.cl', {
          rol: 'teacher',
          estado: 'revoked',
          fecha_registro: '2026-11-15T10:00:00Z',
          fecha_revocacion: '2026-11-20T10:00:00Z',
          cuenta_activada: true,
          invitacion: null,
        }),
      ],
    }));

    const entries = await whitelistService.fetchEntries();

    expect(requests()).toEqual(['GET /usuarios/']);
    expect(entries).toEqual([
      {
        id: '2',
        email: 'beto@ucen.cl',
        role: 'teacher',
        status: 'revoked',
        addedAt: '2026-11-15T10:00:00Z',
        revokedAt: '2026-11-20T10:00:00Z',
        accountActivated: true,
      },
      {
        id: '1',
        email: 'ana@ucen.cl',
        role: 'student',
        status: 'active',
        addedAt: '2026-10-01T10:00:00Z',
        revokedAt: null,
        // Un backend anterior a las contraseñas por correo no envía cuenta_activada.
        accountActivated: null,
      },
    ]);
  });

  it('ordena por la fecha real aunque cambie la zona horaria', async () => {
    api(() => ({
      status: 200,
      body: [
        // 11:00 en -03:00 son las 14:00 UTC y 10:30 en -04:00 son las 14:30 UTC:
        // comparando el texto, "11:00" parecería posterior, pero es anterior.
        apiUser(1, 'antes@ucen.cl', { fecha_registro: '2026-04-05T11:00:00-03:00' }),
        apiUser(2, 'despues@ucen.cl', { fecha_registro: '2026-04-05T10:30:00-04:00' }),
      ],
    }));

    const entries = await whitelistService.fetchEntries();

    expect(entries.map((entry) => entry.email)).toEqual(['despues@ucen.cl', 'antes@ucen.cl']);
  });

  it('rechaza un registro con un formato inesperado', async () => {
    api(() => ({ status: 200, body: [apiUser(1, 'ana@ucen.cl', { rol: 'invitado' })] }));

    await expect(whitelistService.fetchEntries()).rejects.toThrow(/formato inválido/);
  });
});

describe('addEntry', () => {
  it('crea el correo normalizado con su rol', async () => {
    api(() => ({ status: 201, body: apiUser(7, 'ana@ucen.cl', { rol: 'teacher' }) }));

    const result = await whitelistService.addEntry({ email: ' Ana@UCEN.cl ', role: 'teacher' });

    expect(requests()).toEqual(['POST /usuarios/']);
    expect(bodyOf(0)).toEqual({ correo: 'ana@ucen.cl', rol: 'teacher' });
    expect(result).toMatchObject({ reactivated: false, entry: { id: '7', role: 'teacher' } });
  });

  it('rechaza un correo que no es @ucen.cl sin llamar a la API', async () => {
    await expect(whitelistService.addEntry({ email: 'ana@gmail.com', role: 'student' })).rejects.toMatchObject({
      code: 'invalid-domain',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('si el correo ya está activo, avisa con already-active', async () => {
    api((_url, { method }) =>
      method === 'POST' ? { status: 400, body: DUPLICATE } : { status: 200, body: [apiUser(3, 'ana@ucen.cl')] },
    );

    await expect(whitelistService.addEntry({ email: 'ana@ucen.cl', role: 'student' })).rejects.toMatchObject({
      code: 'already-active',
    });
    expect(requests()).toEqual(['POST /usuarios/', 'GET /usuarios/']);
  });

  it('si el correo estaba revocado, lo reactiva con el rol elegido', async () => {
    api((_url, { method }) => {
      if (method === 'POST') return { status: 400, body: DUPLICATE };
      if (method === 'GET') return { status: 200, body: [apiUser(3, 'ana@ucen.cl', { estado: 'revoked' })] };
      return { status: 200, body: apiUser(3, 'ana@ucen.cl', { rol: 'teacher' }) };
    });

    const result = await whitelistService.addEntry({ email: 'ana@ucen.cl', role: 'teacher' });

    expect(requests()).toEqual(['POST /usuarios/', 'GET /usuarios/', 'PATCH /usuarios/3/']);
    expect(bodyOf(2)).toEqual({ rol: 'teacher', estado: 'active', fecha_revocacion: null });
    expect(result).toMatchObject({ reactivated: true, entry: { status: 'active', role: 'teacher' } });
  });
});

describe('importEntries', () => {
  it('crea los nuevos, reactiva los revocados y omite el resto', async () => {
    api((_url, { method }) => {
      if (method === 'GET') {
        return {
          status: 200,
          body: [apiUser(1, 'activo@ucen.cl'), apiUser(2, 'revocado@ucen.cl', { estado: 'revoked' })],
        };
      }
      return { status: method === 'POST' ? 201 : 200, body: apiUser(9, 'x@ucen.cl') };
    });

    const result = await whitelistService.importEntries({
      emails: ['nuevo@ucen.cl', 'NUEVO@ucen.cl', 'activo@ucen.cl', 'revocado@ucen.cl', 'otro@gmail.com', 'mal'],
      role: 'student',
    });

    expect(result).toEqual({ added: 1, reactivated: 1, skipped: 4, invitationsFailed: 0 });
    expect(requests()).toEqual(['GET /usuarios/', 'POST /usuarios/', 'PATCH /usuarios/2/']);
    expect(bodyOf(1)).toEqual({ correo: 'nuevo@ucen.cl', rol: 'student' });
  });

  it('si una petición falla, lanza el error', async () => {
    api((_url, { method }) =>
      method === 'GET' ? { status: 200, body: [] } : { status: 500, body: { error: 'error_servidor' } },
    );

    await expect(
      whitelistService.importEntries({ emails: ['a@ucen.cl', 'b@ucen.cl'], role: 'student' }),
    ).rejects.toMatchObject({ status: 500 });
  });
});

describe('revokeAccess y restoreAccess', () => {
  it('revocar cambia el estado y guarda la fecha', async () => {
    api(() => ({
      status: 200,
      body: apiUser(4, 'ana@ucen.cl', { estado: 'revoked', fecha_revocacion: '2026-11-29T12:00:00Z' }),
    }));

    const entry = await whitelistService.revokeAccess('4');

    expect(requests()).toEqual(['PATCH /usuarios/4/']);
    expect(bodyOf(0)).toMatchObject({ estado: 'revoked', fecha_revocacion: expect.any(String) });
    expect(entry).toMatchObject({ status: 'revoked', revokedAt: '2026-11-29T12:00:00Z' });
  });

  it('restablecer vuelve a activo y borra la fecha de revocación', async () => {
    api(() => ({ status: 200, body: apiUser(4, 'ana@ucen.cl') }));

    await whitelistService.restoreAccess('4');

    expect(bodyOf(0)).toEqual({ estado: 'active', fecha_revocacion: null });
  });

  it('un correo que ya no existe da not-found', async () => {
    api(() => ({ status: 404, body: { error: 'no_encontrado' } }));

    await expect(whitelistService.revokeAccess('4')).rejects.toMatchObject({ code: 'not-found' });
  });
});

describe('invitación por correo', () => {
  const FALLO = {
    enviada: false,
    error: 'correo_no_enviado',
    mensaje: 'No se pudo enviar la invitación. La cuenta quedó con la invitación pendiente.',
    campos: {},
  };

  it('al autorizar, devuelve que la invitación salió y la cuenta sin activar', async () => {
    api(() => ({ status: 201, body: apiUser(7, 'ana@ucen.cl', { cuenta_activada: false, invitacion: { enviada: true } }) }));

    const result = await whitelistService.addEntry({ email: 'ana@ucen.cl', role: 'student' });

    expect(result).toMatchObject({ invitation: { sent: true }, entry: { accountActivated: false } });
  });

  it('si la invitación no salió, el correo queda autorizado y trae el mensaje', async () => {
    api(() => ({ status: 201, body: apiUser(7, 'ana@ucen.cl', { cuenta_activada: false, invitacion: FALLO }) }));

    const result = await whitelistService.addEntry({ email: 'ana@ucen.cl', role: 'student' });

    expect(result).toMatchObject({ entry: { id: '7' }, invitation: { sent: false, message: FALLO.mensaje } });
  });

  it('sin invitación en la respuesta, invitation es null', async () => {
    api(() => ({ status: 201, body: apiUser(7, 'ana@ucen.cl', { cuenta_activada: true, invitacion: null }) }));

    const result = await whitelistService.addEntry({ email: 'ana@ucen.cl', role: 'student' });

    expect(result.invitation).toBeNull();
  });

  it('la carga masiva cuenta las invitaciones que no salieron', async () => {
    api((_url, { method, body }) => {
      if (method === 'GET') return { status: 200, body: [] };
      // Al correo b@ucen.cl la invitación no le sale.
      const { correo } = JSON.parse(body ?? '{}') as { correo: string };
      const invitacion = correo === 'b@ucen.cl' ? FALLO : { enviada: true };
      return { status: 201, body: apiUser(9, correo, { cuenta_activada: false, invitacion }) };
    });

    const result = await whitelistService.importEntries({ emails: ['a@ucen.cl', 'b@ucen.cl'], role: 'student' });

    expect(result).toEqual({ added: 2, reactivated: 0, skipped: 0, invitationsFailed: 1 });
  });

  it('restablecer devuelve el resultado de la invitación', async () => {
    api(() => ({ status: 200, body: apiUser(4, 'ana@ucen.cl', { cuenta_activada: false, invitacion: { enviada: true } }) }));

    const result = await whitelistService.restoreAccess('4');

    expect(result).toMatchObject({ entry: { status: 'active' }, invitation: { sent: true } });
  });

  it('reenviar la invitación hace POST a invitar/ y devuelve el mensaje', async () => {
    api(() => ({ status: 200, body: { mensaje: 'Invitación enviada a ana@ucen.cl.' } }));

    await expect(whitelistService.resendInvitation('4')).resolves.toBe('Invitación enviada a ana@ucen.cl.');
    expect(requests()).toEqual(['POST /usuarios/4/invitar/']);
  });

  it('reenviar a una cuenta ya activada deja pasar el 409 con su mensaje', async () => {
    const mensaje = 'Esta cuenta ya creó su contraseña: no necesita invitación.';
    api(() => ({ status: 409, body: { error: 'cuenta_activada', mensaje, campos: {} } }));

    await expect(whitelistService.resendInvitation('4')).rejects.toMatchObject({
      status: 409,
      code: 'cuenta_activada',
      message: mensaje,
    });
  });

  it('reenviar a un correo que ya no existe da not-found', async () => {
    api(() => ({ status: 404, body: { error: 'no_encontrado' } }));

    await expect(whitelistService.resendInvitation('4')).rejects.toMatchObject({ code: 'not-found' });
  });
});

describe('deleteEntry (CAM-24)', () => {
  it('elimina el correo con DELETE', async () => {
    api(() => ({ status: 204 }));

    await whitelistService.deleteEntry('4');

    expect(requests()).toEqual(['DELETE /usuarios/4/']);
  });

  it('un correo que ya no existe da not-found', async () => {
    api(() => ({ status: 404, body: { error: 'no_encontrado' } }));

    await expect(whitelistService.deleteEntry('4')).rejects.toMatchObject({ code: 'not-found' });
  });

  it('sin permiso, deja pasar el error de la API', async () => {
    api(() => ({ status: 403, body: { error: 'sin_permiso', mensaje: 'Tu rol no tiene permiso.' } }));

    await expect(whitelistService.deleteEntry('4')).rejects.toMatchObject({ status: 403, code: 'sin_permiso' });
  });
});
