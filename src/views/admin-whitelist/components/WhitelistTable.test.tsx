/**
 * Pruebas de la tabla de la whitelist: la invitación pendiente y sus botones.
 *
 * La tabla global dibuja cada fila dos veces (tabla en escritorio y tarjeta
 * en celular, ocultas con CSS que jsdom no aplica): las pruebas buscan solo
 * dentro de la tabla.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { WhitelistEntry } from '../../../models/whitelist';
import type { WhitelistAction } from '../hooks/useWhitelist';
import WhitelistTable from './WhitelistTable';

/** Correo de prueba: activo y con la contraseña ya creada, salvo lo que se cambie. */
function entry(id: string, email: string, extra: Partial<WhitelistEntry> = {}): WhitelistEntry {
  return {
    id,
    email,
    role: 'student',
    status: 'active',
    addedAt: '2026-11-01T10:00:00Z',
    revokedAt: null,
    accountActivated: true,
    ...extra,
  };
}

const ACTIVADA = entry('1', 'ana@ucen.cl');
const PENDIENTE = entry('2', 'beto@ucen.cl', { accountActivated: false });
const REVOCADA = entry('3', 'caro@ucen.cl', {
  status: 'revoked',
  revokedAt: '2026-11-20T10:00:00Z',
  accountActivated: false,
});

const onResendInvitation = jest.fn<(entry: WhitelistEntry) => void>();

/**
 * Dibuja la tabla con los correos, la acción en curso y los ids con una
 * invitación recién enviada (en espera).
 */
function renderTable(
  entries: WhitelistEntry[],
  pending: Record<string, WhitelistAction> = {},
  recentlySent: string[] = [],
) {
  render(
    <WhitelistTable
      entries={entries}
      isLoading={false}
      emptyMessage="Sin correos"
      pendingAction={(id) => pending[id] ?? null}
      onRevoke={() => undefined}
      onRestore={() => undefined}
      onDelete={() => undefined}
      onResendInvitation={onResendInvitation}
      isInvitationRecentlySent={(id) => recentlySent.includes(id)}
    />,
  );
  return within(screen.getByRole('table'));
}

/** Fila de la tabla que contiene el correo. */
function rowOf(table: ReturnType<typeof renderTable>, email: string) {
  return within(table.getByText(email).closest('tr') as HTMLElement);
}

beforeEach(() => {
  onResendInvitation.mockReset();
});

describe('WhitelistTable: invitación pendiente', () => {
  it('marca solo los correos activos que aún no crean su contraseña', () => {
    const table = renderTable([ACTIVADA, PENDIENTE, REVOCADA]);

    expect(rowOf(table, 'beto@ucen.cl').getByText('Invitación pendiente')).toBeInTheDocument();
    expect(rowOf(table, 'ana@ucen.cl').queryByText('Invitación pendiente')).not.toBeInTheDocument();
    // Un correo revocado no puede recibir la invitación: primero hay que restablecerlo.
    expect(rowOf(table, 'caro@ucen.cl').queryByText('Invitación pendiente')).not.toBeInTheDocument();
  });

  it('el botón de reenviar aparece solo en la invitación pendiente y la reenvía', async () => {
    const table = renderTable([ACTIVADA, PENDIENTE]);

    expect(table.queryByRole('button', { name: 'Reenviar invitación a ana@ucen.cl' })).not.toBeInTheDocument();
    await userEvent.setup().click(table.getByRole('button', { name: 'Reenviar invitación a beto@ucen.cl' }));

    expect(onResendInvitation).toHaveBeenCalledWith(PENDIENTE);
  });

  it('mientras se reenvía, desactiva los demás botones de esa fila', () => {
    const table = renderTable([PENDIENTE], { '2': 'resend' });
    const row = rowOf(table, 'beto@ucen.cl');

    expect(row.getByRole('button', { name: 'Reenviar invitación a beto@ucen.cl' })).toBeDisabled();
    expect(row.getByRole('button', { name: 'Revocar acceso de beto@ucen.cl' })).toBeDisabled();
    expect(row.getByRole('button', { name: 'Eliminar definitivamente a beto@ucen.cl' })).toBeDisabled();
  });

  it('con la invitación recién enviada, el botón dice "Invitación enviada" y está desactivado', async () => {
    const table = renderTable([PENDIENTE], {}, ['2']);
    const row = rowOf(table, 'beto@ucen.cl');

    const sent = row.getByRole('button', { name: 'Invitación enviada a beto@ucen.cl' });
    expect(sent).toBeDisabled();
    expect(row.queryByRole('button', { name: 'Reenviar invitación a beto@ucen.cl' })).not.toBeInTheDocument();
    await userEvent.setup().click(sent);
    expect(onResendInvitation).not.toHaveBeenCalled();
  });

  it('sin el dato del servidor (null) no muestra la invitación pendiente', () => {
    const table = renderTable([entry('4', 'dani@ucen.cl', { accountActivated: null })]);

    expect(table.queryByText('Invitación pendiente')).not.toBeInTheDocument();
    expect(table.queryByRole('button', { name: /Reenviar invitación/ })).not.toBeInTheDocument();
  });
});
