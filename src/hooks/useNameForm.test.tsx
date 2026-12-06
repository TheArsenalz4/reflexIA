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
import {
  FIRST_NAME_REQUIRED_MESSAGE,
  joinFullName,
  LAST_NAME_REQUIRED_MESSAGE,
  splitFullName,
  useNameForm,
} from './useNameForm';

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

describe('joinFullName y splitFullName', () => {
  it('une nombre y apellido en una línea con un solo espacio', () => {
    expect(joinFullName('  Ana ', ' Pérez   Soto ')).toBe('Ana Pérez Soto');
  });

  it('divide en la primera palabra y el resto, y al unir se obtiene lo mismo', () => {
    const parts = splitFullName('María José Pérez Soto');

    expect(parts).toEqual({ firstName: 'María', lastName: 'José Pérez Soto' });
    expect(joinFullName(parts.firstName, parts.lastName)).toBe('María José Pérez Soto');
    expect(splitFullName('')).toEqual({ firstName: '', lastName: '' });
  });
});

describe('useNameForm', () => {
  it('guarda nombre y apellido como una sola línea', async () => {
    updateName.mockResolvedValue(undefined);
    const result = renderNameForm();

    let saved = false;
    await act(async () => {
      saved = await result.current.submit(' Ana ', 'Pérez Soto');
    });

    expect(saved).toBe(true);
    expect(updateName).toHaveBeenCalledWith('Ana Pérez Soto');
    expect(result.current.status).toBe('success');
  });

  it('exige el nombre y el apellido sin llamar a la API', async () => {
    const result = renderNameForm();

    await act(async () => {
      await result.current.submit('', 'Pérez');
    });
    expect(result.current.error).toEqual({ message: FIRST_NAME_REQUIRED_MESSAGE, field: 'firstName' });

    await act(async () => {
      await result.current.submit('Ana', '   ');
    });
    expect(result.current.error).toEqual({ message: LAST_NAME_REQUIRED_MESSAGE, field: 'lastName' });
    expect(updateName).not.toHaveBeenCalled();
  });

  it('muestra el motivo del servidor cuando rechaza el nombre', async () => {
    updateName.mockRejectedValue(new UserNameError('invalid-name', 'El nombre es demasiado corto.'));
    const result = renderNameForm();

    await act(async () => {
      await result.current.submit('A', 'B');
    });

    expect(result.current.status).toBe('error');
    expect(result.current.error).toEqual({ message: 'El nombre es demasiado corto.', field: null });
  });

  it('un error inesperado da el mensaje general y reset lo limpia', async () => {
    updateName.mockRejectedValue(new Error('falla'));
    const result = renderNameForm();

    await act(async () => {
      await result.current.submit('Ana', 'Pérez');
    });
    expect(result.current.error?.message).toBe(NAME_UNAVAILABLE_MESSAGE);

    act(() => result.current.reset());
    expect(result.current.error).toBeNull();
    expect(result.current.status).toBe('idle');
  });
});
