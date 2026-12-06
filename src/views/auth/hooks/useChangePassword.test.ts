/**
 * Pruebas del hook para cambiar la contraseña con la sesión iniciada (HU-08).
 *
 * El servicio se reemplaza con `jest.mock`; `PasswordError` es el real.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react';

import { PasswordError } from '../../../services/passwordService';
import { PASSWORD_MISMATCH_MESSAGE } from './passwordForm';
import { EMPTY_CURRENT_PASSWORD_MESSAGE, useChangePassword } from './useChangePassword';

const mockChangePassword = jest.fn<(current: string, next: string) => Promise<string>>();

jest.mock('../../../services/passwordService', () => {
  const actual = jest.requireActual<typeof import('../../../services/passwordService')>(
    '../../../services/passwordService',
  );
  return { ...actual, changePassword: (current: string, next: string) => mockChangePassword(current, next) };
});

beforeEach(() => {
  mockChangePassword.mockReset();
});

describe('useChangePassword', () => {
  it('cambia la contraseña y deja el mensaje del servidor', async () => {
    mockChangePassword.mockResolvedValue('Tu contraseña cambió.');
    const { result } = renderHook(() => useChangePassword());

    await act(() => result.current.submit('actual', 'nueva segura', 'nueva segura'));

    expect(mockChangePassword).toHaveBeenCalledWith('actual', 'nueva segura');
    expect(result.current.status).toBe('success');
    expect(result.current.successMessage).toBe('Tu contraseña cambió.');
  });

  it('revisa en el navegador la contraseña actual vacía y la confirmación', async () => {
    const { result } = renderHook(() => useChangePassword());

    await act(() => result.current.submit('', 'nueva segura', 'nueva segura'));
    expect(result.current.error?.message).toBe(EMPTY_CURRENT_PASSWORD_MESSAGE);

    await act(() => result.current.submit('actual', 'nueva segura', 'otra'));
    expect(result.current.error?.message).toBe(PASSWORD_MISMATCH_MESSAGE);
    expect(mockChangePassword).not.toHaveBeenCalled();
  });

  it('una contraseña actual incorrecta queda como error y reset lo limpia', async () => {
    mockChangePassword.mockRejectedValue(
      new PasswordError('wrong-current-password', 'La contraseña actual no es correcta.'),
    );
    const { result } = renderHook(() => useChangePassword());

    await act(() => result.current.submit('mala', 'nueva segura', 'nueva segura'));
    expect(result.current.error).toMatchObject({ code: 'wrong-current-password' });

    act(() => result.current.reset());
    expect(result.current.status).toBe('idle');
    expect(result.current.error).toBeNull();
  });
});
