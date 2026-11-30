/**
 * Pruebas de la eliminación definitiva en el hook de la whitelist (CAM-24).
 *
 * El servicio se reemplaza con `jest.mock` (Jest lo sube al inicio del
 * archivo, por eso las funciones simuladas empiezan con "mock") y la sesión
 * se entrega con `AuthContext.Provider`.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ContextType, ReactNode } from 'react';

import { AuthContext } from '../../../context/AuthContext';
import type { WhitelistEntry } from '../../../models/whitelist';
import { useWhitelist } from './useWhitelist';

const mockFetchEntries = jest.fn<() => Promise<WhitelistEntry[]>>();
const mockDeleteEntry = jest.fn<(id: string) => Promise<void>>();

jest.mock('../../../services/whitelistService', () => {
  const actual = jest.requireActual<typeof import('../../../services/whitelistService')>(
    '../../../services/whitelistService',
  );
  return {
    ...actual,
    whitelistService: {
      fetchEntries: () => mockFetchEntries(),
      deleteEntry: (id: string) => mockDeleteEntry(id),
    },
  };
});

function entry(id: string, email: string, role: WhitelistEntry['role'] = 'student'): WhitelistEntry {
  return { id, email, role, status: 'active', addedAt: '2026-11-01T10:00:00Z', revokedAt: null };
}

const ADMIN = entry('1', 'admin@ucen.cl', 'admin');
const STUDENT = entry('2', 'ana@ucen.cl');

/** Monta el hook con la sesión del administrador. */
async function renderWhitelist() {
  const session: NonNullable<ContextType<typeof AuthContext>> = {
    user: { uid: ADMIN.email, id: 1, email: 'Admin@ucen.cl', name: 'Admin' },
    role: 'admin',
    status: 'authenticated',
    sessionNotice: null,
    signIn: async () => 'admin',
    signOut: async () => undefined,
    retryAuthorization: () => undefined,
  };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthContext.Provider value={session}>{children}</AuthContext.Provider>
  );

  const view = renderHook(() => useWhitelist(), { wrapper });
  await waitFor(() => expect(view.result.current.isLoading).toBe(false));
  return view.result;
}

beforeEach(() => {
  mockFetchEntries.mockReset().mockResolvedValue([ADMIN, STUDENT]);
  mockDeleteEntry.mockReset().mockResolvedValue(undefined);
});

describe('useWhitelist: eliminar definitivamente', () => {
  it('elimina el correo y lo quita de la lista', async () => {
    const result = await renderWhitelist();

    await act(() => result.current.deleteEntry(STUDENT));

    expect(mockDeleteEntry).toHaveBeenCalledWith('2');
    expect(result.current.entries).toEqual([ADMIN]);
    expect(result.current.notice).toMatchObject({ tone: 'success' });
  });

  it('no deja al administrador eliminar su propia cuenta', async () => {
    const result = await renderWhitelist();

    await act(() => result.current.deleteEntry(ADMIN));

    expect(mockDeleteEntry).not.toHaveBeenCalled();
    expect(result.current.entries).toHaveLength(2);
    expect(result.current.notice).toMatchObject({ tone: 'error', message: expect.stringMatching(/propia cuenta/) });
  });
});
