/**
 * Pruebas de la pantalla de inicio de sesión (HU-08).
 *
 * La vista se monta dentro de `AuthContext.Provider` con una sesión simulada,
 * así no se necesita el backend: cada prueba decide qué responde `signIn`.
 * `MemoryRouter` reemplaza al navegador para comprobar a qué panel se redirige.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ContextType } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { AuthContext } from '../../context/AuthContext';
import type { WhitelistRole } from '../../models/whitelist';
import { StudentAuthError } from '../../services/authService';
import LoginView from './LoginView';

type AuthValue = NonNullable<ContextType<typeof AuthContext>>;

const signIn = jest.fn<AuthValue['signIn']>();

/**
 * Monta el login con la sesión indicada y una ruta por cada panel.
 * `from` simula la página de la que venía (la que guarda RequireAuth).
 */
function renderLogin(overrides: Partial<AuthValue> = {}, from?: string) {
  const value: AuthValue = {
    user: null,
    role: null,
    status: 'unauthenticated',
    sessionNotice: null,
    signIn,
    signOut: async () => undefined,
    retryAuthorization: () => undefined,
    updateName: async () => undefined,
    ...overrides,
  };

  render(
    <AuthContext.Provider value={value}>
      <MemoryRouter
        initialEntries={[{ pathname: '/iniciar-sesion', state: from ? { from } : null }]}
        // Opciones de React Router v7: evitan avisos en la salida de las pruebas.
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <Routes>
          <Route path="/iniciar-sesion" element={<LoginView />} />
          <Route path="/estudiante" element={<p>Panel del estudiante</p>} />
          <Route path="/docente" element={<p>Panel docente</p>} />
          <Route path="/docente/plazos" element={<p>Plazos e intentos</p>} />
          <Route path="/admin" element={<p>Panel de administración</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

/** Escribe el correo y la contraseña y envía el formulario. */
async function submit(email: string, password = 'clave-segura') {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Correo institucional'), email);
  await user.type(screen.getByLabelText('Contraseña'), password);
  await user.click(screen.getByRole('button', { name: /iniciar sesión/i }));
}

beforeEach(() => {
  signIn.mockReset();
});

describe('LoginView: formulario', () => {
  it('el botón del ojo muestra y oculta la contraseña', async () => {
    renderLogin();
    const user = userEvent.setup();
    const field = screen.getByLabelText('Contraseña');

    await user.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(field).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Ocultar contraseña' }));
    expect(field).toHaveAttribute('type', 'password');
  });

  it('enlaza a recuperar la contraseña', () => {
    renderLogin();

    expect(screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' })).toHaveAttribute(
      'href',
      '/recuperar-contrasena',
    );
  });

  it('muestra el correo, la contraseña y el botón para entrar', () => {
    renderLogin();

    expect(screen.getByRole('heading', { name: 'Inicia sesión' })).toBeInTheDocument();
    expect(screen.getByLabelText('Correo institucional')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: /iniciar sesión/i })).toBeEnabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('LoginView: correo institucional', () => {
  it('avisa mientras se escribe si el correo no termina en @ucen.cl', async () => {
    renderLogin();

    await userEvent.setup().type(screen.getByLabelText('Correo institucional'), 'ana@gmail.com');

    expect(screen.getByRole('alert')).toHaveTextContent('Debe terminar en @ucen.cl.');
    expect(screen.getByLabelText('Correo institucional')).toHaveAttribute('aria-invalid', 'true');
  });

  it('con un correo que no es @ucen.cl no intenta iniciar sesión y explica el error', async () => {
    renderLogin();

    await submit('ana@gmail.com');

    expect(signIn).not.toHaveBeenCalled();
    expect(
      screen.getByText('Ingresa un correo institucional válido que termine en @ucen.cl.'),
    ).toBeInTheDocument();
  });
});

describe('LoginView: inicio de sesión', () => {
  it.each<[WhitelistRole, string]>([
    ['student', 'Panel del estudiante'],
    ['teacher', 'Panel docente'],
    ['admin', 'Panel de administración'],
  ])('con rol %s entra a su panel', async (role, panel) => {
    signIn.mockResolvedValueOnce(role);
    renderLogin();

    await submit('ana@ucen.cl');

    expect(signIn).toHaveBeenCalledWith('ana@ucen.cl', 'clave-segura');
    expect(await screen.findByText(panel)).toBeInTheDocument();
  });

  it('con credenciales incorrectas da un mensaje que no revela si el correo existe', async () => {
    signIn.mockRejectedValueOnce(new StudentAuthError('invalid-credentials'));
    renderLogin();

    await submit('ana@ucen.cl', 'mala');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos iniciar sesión. Verifica tus credenciales y que tu correo esté autorizado.',
    );
  });

  it('si el servidor no responde, pide revisar la conexión', async () => {
    signIn.mockRejectedValueOnce(new StudentAuthError('unavailable'));
    renderLogin();

    await submit('ana@ucen.cl');

    expect(await screen.findByRole('alert')).toHaveTextContent('Revisa tu conexión');
  });

  it('muestra los intentos que quedan según el servidor', async () => {
    const detail = 'Usuario o contraseña incorrectos. Te quedan 3 intentos antes de que tu cuenta se bloquee por 6 minutos.';
    signIn.mockRejectedValueOnce(new StudentAuthError('invalid-credentials', detail));
    renderLogin();

    await submit('ana@ucen.cl', 'mala');

    expect(await screen.findByRole('alert')).toHaveTextContent('Te quedan 3 intentos');
  });

  it('con la cuenta bloqueada dice cuánto falta, no que revise la conexión', async () => {
    signIn.mockRejectedValueOnce(
      new StudentAuthError('locked', 'Demasiados intentos fallidos: tu cuenta está bloqueada. Vuelve a intentarlo en 6 minutos.'),
    );
    renderLogin();

    await submit('ana@ucen.cl');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Vuelve a intentarlo en 6 minutos.');
    expect(alert).not.toHaveTextContent('conexión');
  });

  it('si ya hay una sesión abierta, va directo al panel del rol', () => {
    renderLogin({ status: 'authenticated', role: 'teacher' });

    expect(screen.getByText('Panel docente')).toBeInTheDocument();
    expect(screen.queryByLabelText('Correo institucional')).not.toBeInTheDocument();
  });
});

describe('LoginView: sesión vencida (F-2)', () => {
  it('explica que la sesión venció', () => {
    renderLogin({ sessionNotice: 'Tu sesión venció. Vuelve a iniciar sesión para continuar donde estabas.' });

    expect(screen.getByRole('status')).toHaveTextContent('Tu sesión venció.');
  });

  it('sin sesión vencida no muestra el aviso', () => {
    renderLogin();

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('al volver a entrar, regresa a la página donde estaba', async () => {
    signIn.mockResolvedValueOnce('teacher');
    renderLogin({}, '/docente/plazos');

    await submit('ana@ucen.cl');

    expect(await screen.findByText('Plazos e intentos')).toBeInTheDocument();
  });

  it('no regresa a una página de otro panel: va al inicio del suyo', async () => {
    signIn.mockResolvedValueOnce('student');
    renderLogin({}, '/docente/plazos');

    await submit('ana@ucen.cl');

    expect(await screen.findByText('Panel del estudiante')).toBeInTheDocument();
  });
});
