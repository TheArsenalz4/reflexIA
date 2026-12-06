/**
 * Pruebas del modal que pide el nombre al entrar por primera vez.
 *
 * Se monta con un `AuthContext.Provider` que guarda el usuario en un estado
 * de React: así `updateName` actualiza la sesión como lo hace el real y se
 * puede comprobar que el modal se cierra solo al guardar.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ContextType } from 'react';

import { AuthContext } from '../context/AuthContext';
import { UserNameError } from '../services/authService';
import type { SessionUser } from '../services/session';
import WelcomeNameModal from './WelcomeNameModal';

type AuthValue = NonNullable<ContextType<typeof AuthContext>>;

/** Lo que responde el servidor al guardar: cada prueba lo programa. */
const saveName = jest.fn<(name: string) => Promise<void>>();

/** Sesión de prueba: `updateName` guarda en el estado si el servidor acepta. */
function SessionWithName({ initialName }: { initialName: string }) {
  const [user, setUser] = useState<SessionUser>({
    uid: 'ana@ucen.cl',
    id: 7,
    email: 'ana@ucen.cl',
    name: initialName,
  });
  const value: AuthValue = {
    user,
    role: 'student',
    status: 'authenticated',
    sessionNotice: null,
    signIn: async () => 'student',
    signOut: async () => undefined,
    retryAuthorization: () => undefined,
    updateName: async (name) => {
      await saveName(name);
      setUser((current) => ({ ...current, name: name.trim() }));
    },
  };
  return (
    <AuthContext.Provider value={value}>
      <WelcomeNameModal />
    </AuthContext.Provider>
  );
}

beforeEach(() => {
  saveName.mockReset();
});

describe('WelcomeNameModal', () => {
  it('no aparece si la persona ya tiene nombre', () => {
    render(<SessionWithName initialName="Ana Pérez" />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sin nombre, aparece y no se puede cerrar sin guardarlo', async () => {
    render(<SessionWithName initialName="" />);

    expect(screen.getByRole('dialog', { name: 'Te damos la bienvenida a ReflexIA' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar' })).not.toBeInTheDocument();
    await userEvent.setup().keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('al guardar el nombre, el modal se cierra solo', async () => {
    saveName.mockResolvedValue(undefined);
    render(<SessionWithName initialName="" />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('Nombre'), 'Ana');
    await user.type(screen.getByLabelText('Apellido'), 'Pérez Soto');
    await user.click(screen.getByRole('button', { name: 'Guardar nombre' }));

    // Nombre y apellido se guardan en una sola línea.
    expect(saveName).toHaveBeenCalledWith('Ana Pérez Soto');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sin apellido, lo pide, marca el campo y sigue abierto', async () => {
    render(<SessionWithName initialName="" />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('Nombre'), 'Ana');
    await user.click(screen.getByRole('button', { name: 'Guardar nombre' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Escribe tu apellido.');
    expect(screen.getByLabelText('Apellido')).toHaveAttribute('aria-invalid', 'true');
    expect(saveName).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('si el servidor rechaza el nombre, muestra el motivo y sigue abierto', async () => {
    saveName.mockRejectedValue(new UserNameError('invalid-name', 'El nombre es demasiado corto.'));
    render(<SessionWithName initialName="" />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('Nombre'), 'A');
    await user.type(screen.getByLabelText('Apellido'), 'B');
    await user.click(screen.getByRole('button', { name: 'Guardar nombre' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('El nombre es demasiado corto.');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
