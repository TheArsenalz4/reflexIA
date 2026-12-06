/**
 * Pruebas de la confirmación de "Eliminar definitivamente" (CAM-24).
 *
 * El botón de confirmar debe quedar desactivado hasta que se escriba el
 * correo exacto del usuario, porque la eliminación no se puede deshacer.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { WhitelistEntry } from '../../../models/whitelist';
import DeleteAccessModal from './DeleteAccessModal';

const ENTRY: WhitelistEntry = {
  id: '4',
  email: 'ana@ucen.cl',
  role: 'student',
  status: 'active',
  addedAt: '2026-11-01T10:00:00Z',
  revokedAt: null,
  accountActivated: true,
};

const onConfirm = jest.fn<(entry: WhitelistEntry) => void>();
const onCancel = jest.fn<() => void>();

function confirmButton() {
  return screen.getByRole('button', { name: /eliminar definitivamente/i });
}

beforeEach(() => {
  onConfirm.mockReset();
  onCancel.mockReset();
  render(<DeleteAccessModal entry={ENTRY} onCancel={onCancel} onConfirm={onConfirm} />);
});

describe('DeleteAccessModal', () => {
  it('advierte que no se puede deshacer y que borra sus intentos, reflexiones y notas', () => {
    expect(screen.getByText('Esta acción no se puede deshacer.')).toBeInTheDocument();
    expect(screen.getByText(/intentos del marco teórico, sus reflexiones/)).toHaveTextContent('sus notas');
  });

  it('no deja confirmar hasta escribir el correo exacto', async () => {
    const user = userEvent.setup();
    const field = screen.getByLabelText(/para confirmar, escribe el correo/i);

    expect(confirmButton()).toBeDisabled();

    await user.type(field, 'ana@ucen');
    expect(confirmButton()).toBeDisabled();

    await user.type(field, '.cl');
    expect(confirmButton()).toBeEnabled();

    await user.click(confirmButton());
    expect(onConfirm).toHaveBeenCalledWith(ENTRY);
  });

  it('acepta el correo con mayúsculas o espacios', async () => {
    await userEvent.setup().type(screen.getByLabelText(/para confirmar/i), ' ANA@ucen.cl ');

    expect(confirmButton()).toBeEnabled();
  });

  it('cancelar no elimina', async () => {
    await userEvent.setup().click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onCancel).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
