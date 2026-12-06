/**
 * Pruebas de la página "Mi cuenta" (HU-08): corregir el nombre y cambiar la
 * contraseña con la sesión iniciada.
 *
 * El servicio de contraseñas se reemplaza con `jest.mock` (la función
 * simulada empieza con "mock" porque Jest sube el reemplazo al inicio del
 * archivo); los hooks y la vista son los reales. La sesión se entrega con
 * `AuthContext.Provider`, con un `updateName` simulado.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ContextType } from 'react';

import { AuthContext } from '../../context/AuthContext';
import { PasswordError } from '../../services/passwordService';
import AccountView from './AccountView';

type AuthValue = NonNullable<ContextType<typeof AuthContext>>;

const updateName = jest.fn<AuthValue['updateName']>();

const mockChangePassword = jest.fn<(current: string, next: string) => Promise<string>>();

jest.mock('../../services/passwordService', () => {
  const actual = jest.requireActual<typeof import('../../services/passwordService')>(
    '../../services/passwordService',
  );
  return { ...actual, changePassword: (current: string, next: string) => mockChangePassword(current, next) };
});

/** Escribe las tres contraseñas y envía el formulario. */
async function fillAndSubmit(current: string, next: string, confirmation = next) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Contraseña actual'), current);
  await user.type(screen.getByLabelText('Contraseña nueva'), next);
  await user.type(screen.getByLabelText('Repite la contraseña nueva'), confirmation);
  await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
  return user;
}

/** Monta la página con una sesión de estudiante que ya tiene nombre. */
function renderAccount() {
  const value: AuthValue = {
    user: { uid: 'ana@ucen.cl', id: 7, email: 'ana@ucen.cl', name: 'Ana Peres' },
    role: 'student',
    status: 'authenticated',
    sessionNotice: null,
    signIn: async () => 'student',
    signOut: async () => undefined,
    retryAuthorization: () => undefined,
    updateName,
  };
  render(
    <AuthContext.Provider value={value}>
      <AccountView />
    </AuthContext.Provider>,
  );
}

beforeEach(() => {
  mockChangePassword.mockReset();
  updateName.mockReset();
});

describe('AccountView: nombre', () => {
  it('divide el nombre guardado en los dos campos y no deja guardar sin cambios', () => {
    renderAccount();

    expect(screen.getByLabelText('Nombre')).toHaveValue('Ana');
    expect(screen.getByLabelText('Apellido')).toHaveValue('Peres');
    expect(screen.getByRole('button', { name: 'Guardar nombre' })).toBeDisabled();
    expect(screen.getByText(/ana@ucen\.cl/)).toBeInTheDocument();
  });

  it('corrige el apellido, guarda la línea completa y avisa que quedó guardado', async () => {
    updateName.mockResolvedValue(undefined);
    renderAccount();
    const user = userEvent.setup();
    const field = screen.getByLabelText('Apellido');

    await user.clear(field);
    await user.type(field, 'Pérez Soto');
    await user.click(screen.getByRole('button', { name: 'Guardar nombre' }));

    expect(updateName).toHaveBeenCalledWith('Ana Pérez Soto');
    const section = screen.getByRole('region', { name: 'Tu nombre' });
    expect(await within(section).findByRole('status')).toHaveTextContent('Nombre guardado.');
  });
});

describe('AccountView: contraseña', () => {
  it('cambia la contraseña, muestra el mensaje y vacía los campos', async () => {
    mockChangePassword.mockResolvedValue('Tu contraseña cambió.');
    renderAccount();

    await fillAndSubmit('actual', 'nueva segura');

    expect(mockChangePassword).toHaveBeenCalledWith('actual', 'nueva segura');
    expect(await screen.findByRole('status')).toHaveTextContent('Tu contraseña cambió.');
    expect(screen.getByLabelText('Contraseña actual')).toHaveValue('');
    expect(screen.getByLabelText('Contraseña nueva')).toHaveValue('');
  });

  it('al volver a escribir después del cambio, quita el aviso', async () => {
    mockChangePassword.mockResolvedValue('Tu contraseña cambió.');
    renderAccount();

    const user = await fillAndSubmit('actual', 'nueva segura');
    await screen.findByRole('status');
    await user.type(screen.getByLabelText('Contraseña actual'), 'x');

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('con la contraseña actual incorrecta muestra el error y conserva lo escrito', async () => {
    mockChangePassword.mockRejectedValue(
      new PasswordError('wrong-current-password', 'La contraseña actual no es correcta.'),
    );
    renderAccount();

    await fillAndSubmit('mala', 'nueva segura');

    expect(await screen.findByRole('alert')).toHaveTextContent('La contraseña actual no es correcta.');
    expect(screen.getByLabelText('Contraseña actual')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Contraseña nueva')).toHaveValue('nueva segura');
  });

  it('avisa si la contraseña nueva no coincide sin llamar a la API', async () => {
    renderAccount();

    await fillAndSubmit('actual', 'nueva segura', 'otra');

    expect(screen.getByRole('alert')).toHaveTextContent(/no coinciden/);
    expect(mockChangePassword).not.toHaveBeenCalled();
  });
});
