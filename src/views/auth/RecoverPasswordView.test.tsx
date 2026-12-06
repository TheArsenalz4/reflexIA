/**
 * Pruebas de la página `/recuperar-contrasena` (HU-08).
 *
 * El servicio se reemplaza con `jest.mock`; el hook y la vista son los reales.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import { PasswordError } from '../../services/passwordService';
import RecoverPasswordView from './RecoverPasswordView';

const mockRequestPasswordReset = jest.fn<(email: string) => Promise<string>>();

jest.mock('../../services/passwordService', () => {
  const actual = jest.requireActual<typeof import('../../services/passwordService')>(
    '../../services/passwordService',
  );
  return { ...actual, requestPasswordReset: (email: string) => mockRequestPasswordReset(email) };
});

/** Monta la página dentro de un router en memoria. */
function renderPage() {
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <RecoverPasswordView />
    </MemoryRouter>,
  );
}

/** Escribe el correo y pide el enlace. */
async function requestLink(email: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Correo institucional'), email);
  await user.click(screen.getByRole('button', { name: 'Enviar enlace' }));
}

beforeEach(() => {
  mockRequestPasswordReset.mockReset();
});

describe('RecoverPasswordView', () => {
  it('pide el enlace y muestra el mensaje del servidor', async () => {
    const mensaje = 'Si el correo está autorizado en ReflexIA, te enviamos un enlace. Revisa también la carpeta de spam.';
    mockRequestPasswordReset.mockResolvedValue(mensaje);
    renderPage();

    await requestLink('ana@ucen.cl');

    expect(mockRequestPasswordReset).toHaveBeenCalledWith('ana@ucen.cl');
    expect(await screen.findByRole('heading', { name: 'Revisa tu correo' })).toBeInTheDocument();
    expect(screen.getByText(mensaje)).toBeInTheDocument();
  });

  it('con demasiados pedidos muestra cuánto esperar y conserva el formulario', async () => {
    const mensaje = 'Pediste demasiados enlaces. Vuelve a intentarlo en 20 minutos.';
    mockRequestPasswordReset.mockRejectedValue(new PasswordError('too-many-requests', mensaje));
    renderPage();

    await requestLink('ana@ucen.cl');

    expect(await screen.findByRole('alert')).toHaveTextContent(mensaje);
    expect(screen.getByLabelText('Correo institucional')).toHaveValue('ana@ucen.cl');
  });

  it('tiene un enlace para volver a iniciar sesión', () => {
    renderPage();

    expect(screen.getByRole('link', { name: /Volver a iniciar sesión/ })).toHaveAttribute('href', '/iniciar-sesion');
  });
});
