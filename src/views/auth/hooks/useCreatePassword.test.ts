/**
 * Pruebas del hook de la página `/crear-contrasena` (HU-08).
 *
 * El servicio se reemplaza con `jest.mock` (Jest lo sube al inicio del
 * archivo, por eso la función simulada empieza con "mock"); `PasswordError`
 * es el real, para que el hook lo reconozca.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react';

import { PasswordError } from '../../../services/passwordService';
import { EMPTY_PASSWORD_MESSAGE, PASSWORD_MISMATCH_MESSAGE } from './passwordForm';
import { useCreatePassword } from './useCreatePassword';

const mockCreatePassword = jest.fn<(uid: string, token: string, password: string) => Promise<string>>();

jest.mock('../../../services/passwordService', () => {
  const actual = jest.requireActual<typeof import('../../../services/passwordService')>(
    '../../../services/passwordService',
  );
  return {
    ...actual,
    createPassword: (uid: string, token: string, password: string) => mockCreatePassword(uid, token, password),
  };
});

beforeEach(() => {
  mockCreatePassword.mockReset();
});

describe('useCreatePassword', () => {
  it('guarda la contraseña y deja el mensaje del servidor', async () => {
    mockCreatePassword.mockResolvedValue('Tu contraseña quedó guardada.');
    const { result } = renderHook(() => useCreatePassword('MQ', 'abc'));

    await act(() => result.current.submit('clave segura', 'clave segura'));

    expect(mockCreatePassword).toHaveBeenCalledWith('MQ', 'abc', 'clave segura');
    expect(result.current.status).toBe('success');
    expect(result.current.successMessage).toBe('Tu contraseña quedó guardada.');
  });

  it('sin uid o token, el enlace es inválido desde el inicio y no llama a la API', async () => {
    const { result } = renderHook(() => useCreatePassword(null, 'abc'));

    expect(result.current.isLinkInvalid).toBe(true);
    await act(() => result.current.submit('clave segura', 'clave segura'));
    expect(mockCreatePassword).not.toHaveBeenCalled();
  });

  it('revisa en el navegador una contraseña vacía o que no coincide', async () => {
    const { result } = renderHook(() => useCreatePassword('MQ', 'abc'));

    await act(() => result.current.submit('   ', '   '));
    expect(result.current.error?.message).toBe(EMPTY_PASSWORD_MESSAGE);

    await act(() => result.current.submit('clave segura', 'clave segur'));
    expect(result.current.error?.message).toBe(PASSWORD_MISMATCH_MESSAGE);
    expect(mockCreatePassword).not.toHaveBeenCalled();
  });

  it('un enlace vencido marca isLinkInvalid y no deja volver a enviarlo', async () => {
    mockCreatePassword.mockRejectedValue(new PasswordError('invalid-link', 'El enlace venció.'));
    const { result } = renderHook(() => useCreatePassword('MQ', 'viejo'));

    await act(() => result.current.submit('clave segura', 'clave segura'));
    expect(result.current.isLinkInvalid).toBe(true);
    expect(result.current.error?.message).toBe('El enlace venció.');

    await act(() => result.current.submit('clave segura', 'clave segura'));
    expect(mockCreatePassword).toHaveBeenCalledTimes(1);
  });

  it('una contraseña rechazada muestra los motivos y permite corregirla', async () => {
    const motivos = ['La contraseña es demasiado corta.'];
    mockCreatePassword
      .mockRejectedValueOnce(new PasswordError('invalid-password', motivos[0], motivos))
      .mockResolvedValueOnce('Tu contraseña quedó guardada.');
    const { result } = renderHook(() => useCreatePassword('MQ', 'abc'));

    await act(() => result.current.submit('1234', '1234'));
    expect(result.current.error).toMatchObject({ code: 'invalid-password', reasons: motivos });
    expect(result.current.isLinkInvalid).toBe(false);

    await act(() => result.current.submit('clave segura', 'clave segura'));
    expect(result.current.status).toBe('success');
  });
});
