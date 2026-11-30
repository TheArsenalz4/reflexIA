/**
 * Pruebas de la sesión global (F-2, HU-08): revisión periódica, sesión
 * vencida y acceso revocado.
 *
 * Se usa el `AuthProvider` real con `fetch` simulado. La revisión periódica
 * se dispara con el evento `focus` (volver a la pestaña), que hace lo mismo
 * que el intervalo de cada minuto sin tener que esperar.
 */

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, render, screen, waitFor } from '@testing-library/react';

import { useAuth } from '../hooks/useAuth';
import { clearSession, getToken, setToken } from '../services/session';
import { AuthProvider, SESSION_EXPIRED_NOTICE } from './AuthContext';

const fetchMock = jest.fn<(...args: any[]) => Promise<unknown>>();
globalThis.fetch = fetchMock as unknown as typeof fetch;

function reply(status: number, body: unknown) {
  return { ok: status < 400, status, json: async () => body };
}

const ME = { id: 1, correo: 'ana@ucen.cl', nombre: 'Ana', rol: 'student' };

/** Muestra el estado de la sesión para poder revisarlo en la pantalla. */
function SessionProbe() {
  const { status, sessionNotice } = useAuth();
  return (
    <>
      <p data-testid="status">{status}</p>
      <p data-testid="notice">{sessionNotice ?? ''}</p>
    </>
  );
}

/** Abre la app con una sesión válida y espera a que quede autenticada. */
async function renderSignedIn() {
  setToken('abc');
  fetchMock.mockResolvedValueOnce(reply(200, ME));
  render(
    <AuthProvider>
      <SessionProbe />
    </AuthProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
}

/** Simula volver a la pestaña: la app vuelve a consultar /auth/yo/. */
async function returnToTab() {
  await act(async () => {
    window.dispatchEvent(new Event('focus'));
  });
}

beforeEach(() => {
  process.env.VITE_API_URL = 'http://api.test/api';
  fetchMock.mockReset();
  clearSession();
  localStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('AuthProvider', () => {
  it('si la sesión vence, la cierra y deja el aviso para el login', async () => {
    await renderSignedIn();
    fetchMock.mockResolvedValueOnce(
      reply(401, { error: 'sesion_vencida', mensaje: 'Tu sesión venció. Vuelve a iniciar sesión.', campos: {} }),
    );

    await returnToTab();

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'));
    expect(screen.getByTestId('notice')).toHaveTextContent(SESSION_EXPIRED_NOTICE);
    expect(getToken()).toBeNull();
  });

  it('si revocan el acceso (403), cierra la sesión sin decir que venció', async () => {
    await renderSignedIn();
    fetchMock.mockResolvedValueOnce(reply(403, { error: 'sin_permiso', mensaje: 'Tu correo no está autorizado.', campos: {} }));

    await returnToTab();

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'));
    expect(screen.getByTestId('notice')).toBeEmptyDOMElement();
  });

  it('un corte de conexión en la revisión periódica no cierra la sesión', async () => {
    await renderSignedIn();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    fetchMock.mockRejectedValueOnce(new TypeError('sin red'));

    await returnToTab();

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
    expect(getToken()).toBe('abc');
  });
});
