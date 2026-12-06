/**
 * Pruebas del hook de la página `/recuperar-contrasena` (HU-08).
 *
 * El servicio se reemplaza con `jest.mock`; `PasswordError` es el real.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react';

import { PasswordError } from '../../../services/passwordService';
import { useRecoverPassword } from './useRecoverPassword';

const mockRequestPasswordReset = jest.fn<(email: string) => Promise<string>>();

jest.mock('../../../services/passwordService', () => {
  const actual = jest.requireActual<typeof import('../../../services/passwordService')>(
    '../../../services/passwordService',
  );
  return { ...actual, requestPasswordReset: (email: string) => mockRequestPasswordReset(email) };
});

beforeEach(() => {
  mockRequestPasswordReset.mockReset();
});

describe('useRecoverPassword', () => {
  it('muestra el mensaje del servidor tras pedir el enlace', async () => {
    mockRequestPasswordReset.mockResolvedValue('Si el correo está autorizado, te enviamos un enlace.');
    const { result } = renderHook(() => useRecoverPassword());

    await act(() => result.current.submit('ana@ucen.cl'));

    expect(mockRequestPasswordReset).toHaveBeenCalledWith('ana@ucen.cl');
    expect(result.current.status).toBe('success');
    expect(result.current.successMessage).toBe('Si el correo está autorizado, te enviamos un enlace.');
  });

  it('con demasiados pedidos muestra el error con los minutos de espera', async () => {
    const mensaje = 'Pediste demasiados enlaces. Vuelve a intentarlo en 20 minutos.';
    mockRequestPasswordReset.mockRejectedValue(new PasswordError('too-many-requests', mensaje));
    const { result } = renderHook(() => useRecoverPassword());

    await act(() => result.current.submit('ana@ucen.cl'));

    expect(result.current.status).toBe('error');
    expect(result.current.error).toMatchObject({ code: 'too-many-requests', message: mensaje });
    expect(result.current.successMessage).toBeNull();
  });
});
