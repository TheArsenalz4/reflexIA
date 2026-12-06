/**
 * Pruebas del hook del nombre (modal de bienvenida y "Mi cuenta").
 *
 * La sesión se entrega con `AuthContext.Provider`, con un `updateName`
 * simulado que cada prueba programa.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react';
import type { ContextType, ReactNode } from 'react';

import { AuthContext } from '../context/AuthContext';
import { NAME_UNAVAILABLE_MESSAGE, UserNameError } from '../services/authService';
import { useNameForm } from './useNameForm';

type AuthValue = NonNullable<ContextType<typeof AuthContext>>;

const updateName = jest.fn<AuthValue['updateName']>();

/** Monta el hook con una sesión de estudiante. */
function renderNameForm() {
  const value: AuthValue = {
    user: { uid: 'ana@ucen.cl', id: 7, email: 'ana@ucen.cl', name: '' },
    role: 'student',
    status: 'authenticated',
    sessionNotice: null,
    signIn: async () => 'student',
    signOut: async () => undefined,
    retryAuthorization: () => undefined,
    updateName,
  };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
  return renderHook(() => useNameForm(), { wrapper }).result;
}

beforeEach(() => {
  updateName.mockReset();
});

describe('useNameForm', () => {
  it('guarda el nombre con updateName', async () => {
    updateName.mockResolvedValue(undefined);
    const result = renderNameForm();

    let saved = false;
    await act(async () => {
      saved = await result.current.submit('Ana Pérez');
    });

    expect(saved).toBe(true);
    expect(updateName).toHaveBeenCalledWith('Ana Pérez');
    expect(result.current.status).toBe('success');
  });

  it('muestra el motivo cuando el nombre no es válido', async () => {
    updateName.mockRejectedValue(new UserNameError('invalid-name', 'Escribe tu nombre y apellido.'));
    const result = renderNameForm();

    await act(async () => {
      await result.current.submit('');
    });

    expect(result.current.status).toBe('error');
    expect(result.current.error).toBe('Escribe tu nombre y apellido.');
  });

  it('un error inesperado da el mensaje general y reset lo limpia', async () => {
    updateName.mockRejectedValue(new Error('falla'));
    const result = renderNameForm();

    await act(async () => {
      await result.current.submit('Ana Pérez');
    });
    expect(result.current.error).toBe(NAME_UNAVAILABLE_MESSAGE);

    act(() => result.current.reset());
    expect(result.current.error).toBeNull();
    expect(result.current.status).toBe('idle');
  });
});
