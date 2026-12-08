/**
 * Pruebas del toast de la whitelist (`ActionNotice`).
 *
 * Usa temporizadores simulados de Jest (`jest.useFakeTimers`) para adelantar
 * el reloj sin esperar los 6 segundos de verdad. `fireEvent` simula el cursor
 * entrando y saliendo del aviso.
 */

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react';

import type { WhitelistNotice } from '../hooks/useWhitelist';
import { NOTICE_DURATION_MS } from '../hooks/useAutoDismiss';
import ActionNotice from './ActionNotice';

const onDismiss = jest.fn<() => void>();

/** Aviso de prueba con el tono indicado. */
function notice(tone: WhitelistNotice['tone'], id = 1): WhitelistNotice {
  const message = tone === 'success' ? 'Invitación enviada a ana@ucen.cl.' : 'No se pudo enviar la invitación.';
  return { id, tone, message };
}

beforeEach(() => {
  jest.useFakeTimers();
  onDismiss.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('ActionNotice', () => {
  it('muestra el éxito como status y lo oculta solo a los 6 segundos', () => {
    render(<ActionNotice notice={notice('success')} onDismiss={onDismiss} />);

    expect(screen.getByRole('status')).toHaveTextContent('Invitación enviada a ana@ucen.cl.');
    act(() => jest.advanceTimersByTime(NOTICE_DURATION_MS - 1));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('un error se muestra como alert y queda hasta cerrarlo con la X', () => {
    render(<ActionNotice notice={notice('error')} onDismiss={onDismiss} />);

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo enviar la invitación.');
    act(() => jest.advanceTimersByTime(NOTICE_DURATION_MS * 10));
    expect(onDismiss).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar aviso' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('con el cursor encima no se oculta, y al salir vuelve a contar', () => {
    render(<ActionNotice notice={notice('success')} onDismiss={onDismiss} />);
    const card = screen.getByText('Invitación enviada a ana@ucen.cl.').parentElement as HTMLElement;

    fireEvent.mouseEnter(card);
    act(() => jest.advanceTimersByTime(NOTICE_DURATION_MS * 2));
    expect(onDismiss).not.toHaveBeenCalled();

    fireEvent.mouseLeave(card);
    act(() => jest.advanceTimersByTime(NOTICE_DURATION_MS));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('queda fijo en pantalla aunque se desplace la página', () => {
    render(<ActionNotice notice={notice('success')} onDismiss={onDismiss} />);

    // El portal lo deja en <body>, dentro de un contenedor con posición fija.
    const region = screen.getByRole('status');
    expect(region.parentElement).toHaveClass('fixed');
    expect(region.parentElement?.parentElement).toBe(document.body);
  });
});
