/**
 * Pruebas de la página para cambiar la contraseña con la sesión iniciada (HU-08).
 *
 * El servicio se reemplaza con `jest.mock` (la función simulada empieza con
 * "mock" porque Jest sube el reemplazo al inicio del archivo); el hook y la
 * vista son los reales.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PasswordError } from '../../services/passwordService';
import ChangePasswordView from './ChangePasswordView';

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

beforeEach(() => {
  mockChangePassword.mockReset();
});

describe('ChangePasswordView', () => {
  it('cambia la contraseña, muestra el mensaje y vacía los campos', async () => {
    mockChangePassword.mockResolvedValue('Tu contraseña cambió.');
    render(<ChangePasswordView />);

    await fillAndSubmit('actual', 'nueva segura');

    expect(mockChangePassword).toHaveBeenCalledWith('actual', 'nueva segura');
    expect(await screen.findByRole('status')).toHaveTextContent('Tu contraseña cambió.');
    expect(screen.getByLabelText('Contraseña actual')).toHaveValue('');
    expect(screen.getByLabelText('Contraseña nueva')).toHaveValue('');
  });

  it('al volver a escribir después del cambio, quita el aviso', async () => {
    mockChangePassword.mockResolvedValue('Tu contraseña cambió.');
    render(<ChangePasswordView />);

    const user = await fillAndSubmit('actual', 'nueva segura');
    await screen.findByRole('status');
    await user.type(screen.getByLabelText('Contraseña actual'), 'x');

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('con la contraseña actual incorrecta muestra el error y conserva lo escrito', async () => {
    mockChangePassword.mockRejectedValue(
      new PasswordError('wrong-current-password', 'La contraseña actual no es correcta.'),
    );
    render(<ChangePasswordView />);

    await fillAndSubmit('mala', 'nueva segura');

    expect(await screen.findByRole('alert')).toHaveTextContent('La contraseña actual no es correcta.');
    expect(screen.getByLabelText('Contraseña actual')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Contraseña nueva')).toHaveValue('nueva segura');
  });

  it('avisa si la contraseña nueva no coincide sin llamar a la API', async () => {
    render(<ChangePasswordView />);

    await fillAndSubmit('actual', 'nueva segura', 'otra');

    expect(screen.getByRole('alert')).toHaveTextContent(/no coinciden/);
    expect(mockChangePassword).not.toHaveBeenCalled();
  });
});
