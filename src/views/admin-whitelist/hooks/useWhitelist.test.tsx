/**
 * Pruebas del hook de la whitelist: eliminación definitiva (CAM-24) y la
 * invitación por correo para crear la contraseña.
 *
 * El servicio se reemplaza con `jest.mock` (Jest lo sube al inicio del
 * archivo, por eso las funciones simuladas empiezan con "mock") y la sesión
 * se entrega con `AuthContext.Provider`.
 */

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ContextType, ReactNode } from 'react';

import { AuthContext } from '../../../context/AuthContext';
import type {
  AddEntryPayload,
  BulkImportPayload,
  BulkImportResult,
  WhitelistEntry,
  WhitelistInvitation,
} from '../../../models/whitelist';
import { ApiError } from '../../../services/apiClient';
import { INVITATION_COOLDOWN_MS, useWhitelist } from './useWhitelist';

/** Resultado de autorizar o restablecer, como lo entrega el servicio. */
type Change = { entry: WhitelistEntry; invitation: WhitelistInvitation | null };

const mockFetchEntries = jest.fn<() => Promise<WhitelistEntry[]>>();
const mockDeleteEntry = jest.fn<(id: string) => Promise<void>>();
const mockAddEntry = jest.fn<(payload: AddEntryPayload) => Promise<Change & { reactivated: boolean }>>();
const mockImportEntries = jest.fn<(payload: BulkImportPayload) => Promise<BulkImportResult>>();
const mockRestoreAccess = jest.fn<(id: string) => Promise<Change>>();
const mockResendInvitation = jest.fn<(id: string) => Promise<string>>();

jest.mock('../../../services/whitelistService', () => {
  const actual = jest.requireActual<typeof import('../../../services/whitelistService')>(
    '../../../services/whitelistService',
  );
  return {
    ...actual,
    whitelistService: {
      fetchEntries: () => mockFetchEntries(),
      deleteEntry: (id: string) => mockDeleteEntry(id),
      addEntry: (payload: AddEntryPayload) => mockAddEntry(payload),
      importEntries: (payload: BulkImportPayload) => mockImportEntries(payload),
      restoreAccess: (id: string) => mockRestoreAccess(id),
      resendInvitation: (id: string) => mockResendInvitation(id),
    },
  };
});

function entry(id: string, email: string, role: WhitelistEntry['role'] = 'student'): WhitelistEntry {
  return {
    id,
    email,
    role,
    status: 'active',
    addedAt: '2026-11-01T10:00:00Z',
    revokedAt: null,
    accountActivated: true,
  };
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
    updateName: async () => undefined,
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
  // Las demás se programan en cada prueba; se reinician para no acumular llamadas.
  mockAddEntry.mockReset();
  mockImportEntries.mockReset();
  mockRestoreAccess.mockReset();
  mockResendInvitation.mockReset();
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

describe('useWhitelist: invitación por correo', () => {
  const NUEVA = { ...entry('3', 'nueva@ucen.cl'), accountActivated: false };
  const FALLO = 'No se pudo enviar la invitación. Vuelve a intentarlo más tarde con "Reenviar invitación".';

  it('al autorizar, avisa que se envió la invitación', async () => {
    mockAddEntry.mockResolvedValue({ entry: NUEVA, invitation: { sent: true }, reactivated: false });
    const result = await renderWhitelist();

    await act(async () => {
      await result.current.addEntry({ email: NUEVA.email, role: 'student' });
    });

    expect(result.current.entries[0]).toEqual(NUEVA);
    expect(result.current.notice).toMatchObject({ tone: 'success', message: expect.stringMatching(/invitación/) });
  });

  it('si la invitación no salió, el correo queda autorizado y el aviso lo dice', async () => {
    mockAddEntry.mockResolvedValue({ entry: NUEVA, invitation: { sent: false, message: FALLO }, reactivated: false });
    const result = await renderWhitelist();

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.addEntry({ email: NUEVA.email, role: 'student' });
    });

    expect(outcome).toEqual({ ok: true });
    expect(result.current.entries).toContainEqual(NUEVA);
    expect(result.current.notice).toMatchObject({ tone: 'error', message: expect.stringContaining(FALLO) });
  });

  it('al restablecer, muestra el mensaje si la invitación no salió', async () => {
    mockRestoreAccess.mockResolvedValue({ entry: NUEVA, invitation: { sent: false, message: FALLO } });
    const result = await renderWhitelist();

    await act(() => result.current.restoreAccess(NUEVA));

    expect(result.current.notice).toMatchObject({ tone: 'error', message: expect.stringContaining(FALLO) });
  });

  it('en la carga masiva cuenta las invitaciones que no salieron', async () => {
    mockImportEntries.mockResolvedValue({ added: 3, reactivated: 0, skipped: 0, invitationsFailed: 2 });
    const result = await renderWhitelist();

    await act(async () => {
      await result.current.importEntries({ emails: ['a@ucen.cl', 'b@ucen.cl', 'c@ucen.cl'], role: 'student' });
    });

    expect(result.current.notice).toMatchObject({
      tone: 'error',
      message: expect.stringMatching(/2 invitaciones no se pudieron enviar/),
    });
  });

  it('cuenta las invitaciones pendientes solo entre los correos activos', async () => {
    const REVOCADA = { ...entry('4', 'caro@ucen.cl'), status: 'revoked' as const, accountActivated: false };
    mockFetchEntries.mockResolvedValue([ADMIN, NUEVA, REVOCADA]);
    const result = await renderWhitelist();

    expect(result.current.stats.pendingInvitations).toBe(1);
  });

  it('mientras se reenvía, la fila queda con la acción resend', async () => {
    let finish: (message: string) => void = () => undefined;
    mockResendInvitation.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    mockFetchEntries.mockResolvedValue([ADMIN, NUEVA]);
    const result = await renderWhitelist();

    let sending: Promise<void> = Promise.resolve();
    act(() => {
      sending = result.current.resendInvitation(NUEVA);
    });
    expect(result.current.pendingAction('3')).toBe('resend');

    await act(async () => {
      finish('Invitación enviada a nueva@ucen.cl.');
      await sending;
    });
    expect(result.current.pendingAction('3')).toBeNull();
  });

  it('reenvía la invitación y muestra el mensaje del servidor', async () => {
    mockResendInvitation.mockResolvedValue('Invitación enviada a nueva@ucen.cl.');
    mockFetchEntries.mockResolvedValue([ADMIN, NUEVA]);
    const result = await renderWhitelist();

    await act(() => result.current.resendInvitation(NUEVA));

    expect(mockResendInvitation).toHaveBeenCalledWith('3');
    expect(result.current.notice).toMatchObject({ tone: 'success', message: 'Invitación enviada a nueva@ucen.cl.' });
    expect(result.current.isPending('3')).toBe(false);
  });

  it('si la cuenta ya creó su contraseña, quita la invitación pendiente', async () => {
    const mensaje = 'Esta cuenta ya creó su contraseña: no necesita invitación.';
    mockResendInvitation.mockRejectedValue(new ApiError(409, 'cuenta_activada', mensaje));
    mockFetchEntries.mockResolvedValue([ADMIN, NUEVA]);
    const result = await renderWhitelist();

    await act(() => result.current.resendInvitation(NUEVA));

    expect(result.current.entries.find((e) => e.id === '3')?.accountActivated).toBe(true);
    expect(result.current.notice).toMatchObject({ tone: 'error', message: mensaje });
  });
});

describe('useWhitelist: espera después de enviar una invitación', () => {
  const NUEVA = { ...entry('3', 'nueva@ucen.cl'), accountActivated: false };

  beforeEach(() => {
    mockFetchEntries.mockResolvedValue([ADMIN, NUEVA]);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('después de reenviar queda en espera un minuto y otro reenvío se ignora', async () => {
    mockResendInvitation.mockResolvedValue('Invitación enviada a nueva@ucen.cl.');
    const result = await renderWhitelist();
    // Reloj simulado desde aquí: el minuto de espera se adelanta sin esperar.
    jest.useFakeTimers();

    await act(() => result.current.resendInvitation(NUEVA));
    expect(result.current.isInvitationRecentlySent('3')).toBe(true);

    await act(() => result.current.resendInvitation(NUEVA));
    expect(mockResendInvitation).toHaveBeenCalledTimes(1);

    act(() => jest.advanceTimersByTime(INVITATION_COOLDOWN_MS));
    expect(result.current.isInvitationRecentlySent('3')).toBe(false);
  });

  it('un doble clic mientras se reenvía envía un solo correo', async () => {
    mockResendInvitation.mockResolvedValue('Invitación enviada a nueva@ucen.cl.');
    const result = await renderWhitelist();

    await act(async () => {
      // Los dos clics llegan antes de que React vuelva a dibujar.
      await Promise.all([result.current.resendInvitation(NUEVA), result.current.resendInvitation(NUEVA)]);
    });

    expect(mockResendInvitation).toHaveBeenCalledTimes(1);
  });

  it('si el correo no salió (503), no queda en espera y se puede reintentar', async () => {
    mockResendInvitation.mockRejectedValue(
      new ApiError(503, 'correo_no_enviado', 'No se pudo enviar la invitación.'),
    );
    const result = await renderWhitelist();

    await act(() => result.current.resendInvitation(NUEVA));

    expect(result.current.isInvitationRecentlySent('3')).toBe(false);
    expect(result.current.notice).toMatchObject({ tone: 'error', message: 'No se pudo enviar la invitación.' });
  });

  it('si la invitación salió sola al autorizar, también queda en espera', async () => {
    mockAddEntry.mockResolvedValue({ entry: NUEVA, invitation: { sent: true }, reactivated: false });
    const result = await renderWhitelist();

    await act(async () => {
      await result.current.addEntry({ email: NUEVA.email, role: 'student' });
    });

    expect(result.current.isInvitationRecentlySent('3')).toBe(true);
  });
});
