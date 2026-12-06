/**
 * Pruebas de la página `/crear-contrasena` (HU-08).
 *
 * El servicio se reemplaza con `jest.mock` (la función simulada empieza con
 * "mock" porque Jest sube el reemplazo al inicio del archivo); el hook y la
 * vista son los reales. `MemoryRouter` entrega el enlace con `uid` y `token`.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { PasswordError } from '../../services/passwordService';
import CreatePasswordView from './CreatePasswordView';

const mockCreatePassword = jest.fn<(uid: string, token: string, password: string) => Promise<string>>();

jest.mock('../../services/passwordService', () => {
  const actual = jest.requireActual<typeof import('../../services/passwordService')>(
    '../../services/passwordService',
  );
  return {
    ...actual,
    createPassword: (uid: string, token: string, password: string) => mockCreatePassword(uid, token, password),
  };
});

/** Monta la página con la dirección indicada y las rutas a las que puede llevar. */
function renderPage(url = '/crear-contrasena?uid=MQ&token=abc-123') {
  render(
    <MemoryRouter initialEntries={[url]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/crear-contrasena" element={<CreatePasswordView />} />
        <Route path="/iniciar-sesion" element={<p>Pantalla de inicio de sesión</p>} />
        <Route path="/recuperar-contrasena" element={<p>Pantalla para recuperar</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

/** Escribe la contraseña y su confirmación y envía el formulario. */
async function fillAndSubmit(password: string, confirmation = password) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Contraseña nueva'), password);
  await user.type(screen.getByLabelText('Repite la contraseña'), confirmation);
  await user.click(screen.getByRole('button', { name: 'Guardar contraseña' }));
  return user;
}

beforeEach(() => {
  mockCreatePassword.mockReset();
});

describe('CreatePasswordView', () => {
  it('muestra las reglas de la contraseña junto al campo', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: 'Crea tu contraseña' })).toBeInTheDocument();
    expect(screen.getByLabelText('Contraseña nueva')).toHaveAccessibleDescription(/al menos 8 caracteres/);
  });

  it('guarda la contraseña con los datos del enlace y ofrece iniciar sesión', async () => {
    mockCreatePassword.mockResolvedValue('Tu contraseña quedó guardada. Ya puedes iniciar sesión con tu correo.');
    renderPage();

    const user = await fillAndSubmit('clave segura');

    expect(mockCreatePassword).toHaveBeenCalledWith('MQ', 'abc-123', 'clave segura');
    expect(await screen.findByRole('heading', { name: 'Contraseña guardada' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(screen.getByText('Pantalla de inicio de sesión')).toBeInTheDocument();
  });

  it('avisa si las contraseñas no coinciden sin llamar a la API', async () => {
    renderPage();

    await fillAndSubmit('clave segura', 'clave segur');

    expect(screen.getByRole('alert')).toHaveTextContent(/no coinciden/);
    expect(mockCreatePassword).not.toHaveBeenCalled();
  });

  it('lista cada motivo cuando el servidor rechaza la contraseña', async () => {
    const motivos = ['La contraseña es demasiado corta.', 'La contraseña es demasiado común.'];
    mockCreatePassword.mockRejectedValue(new PasswordError('invalid-password', motivos.join(' '), motivos));
    renderPage();

    await fillAndSubmit('1234');

    const items = await screen.findAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual(motivos);
  });

  it('con un enlace vencido ofrece pedir uno nuevo', async () => {
    mockCreatePassword.mockRejectedValue(
      new PasswordError('invalid-link', 'El enlace no es válido, ya se usó o venció.'),
    );
    renderPage();

    const user = await fillAndSubmit('clave segura');

    expect(await screen.findByRole('heading', { name: 'El enlace ya no sirve' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Pedir un enlace nuevo' }));
    expect(screen.getByText('Pantalla para recuperar')).toBeInTheDocument();
  });

  it('un enlace sin token muestra de inmediato que no sirve', () => {
    renderPage('/crear-contrasena?uid=MQ');

    expect(screen.getByRole('heading', { name: 'El enlace ya no sirve' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Contraseña nueva')).not.toBeInTheDocument();
  });

  it('el botón del ojo muestra y oculta la contraseña', async () => {
    renderPage();
    const user = userEvent.setup();
    const field = screen.getByLabelText('Contraseña nueva');

    expect(field).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Mostrar contraseña nueva' }));
    expect(field).toHaveAttribute('type', 'text');
  });
});
