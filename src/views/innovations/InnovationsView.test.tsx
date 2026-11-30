/**
 * P-5: la biblioteca de innovaciones contra la API (HU-07), con `fetch`
 * simulado.
 */

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { clearSession, setToken } from '../../services/session';
import InnovationsView from './InnovationsView';

const fetchMock = jest.fn<(...args: any[]) => Promise<unknown>>();

/** Programa la siguiente respuesta de la API. */
function respond(body: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce({ ok: status < 400, status, json: async () => body });
}

/** Caso tal como lo entrega la API. */
function apiCase(id: number, titulo: string, categoria: string) {
  return {
    id,
    titulo,
    categoria,
    resumen: `Resumen de ${titulo}`,
    contexto: 'Contexto del caso',
    desafio: 'Desafío del caso',
    actuacion: 'Actuación del caso',
    pasos: [
      { id: 2, orden: 2, texto: 'Segundo paso' },
      { id: 1, orden: 1, texto: 'Primer paso' },
    ],
    impacto_esperado: 'Impacto del caso',
    etiquetas: ['participación'],
  };
}

const cases = [
  apiCase(1, 'Estaciones de aprendizaje', 'teaching'),
  apiCase(2, 'Retroalimentación entre pares', 'formative'),
];

beforeEach(() => {
  process.env.VITE_API_URL = 'http://api.test/api';
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  fetchMock.mockReset();
  clearSession();
  setToken('token-de-prueba');
});

describe('InnovationsView', () => {
  it('muestra las innovaciones publicadas que devuelve la API', async () => {
    respond(cases);
    render(<InnovationsView />);

    expect(await screen.findByText('Estaciones de aprendizaje')).toBeInTheDocument();
    expect(screen.getByText('Retroalimentación entre pares')).toBeInTheDocument();
    expect(screen.getByText('2 casos disponibles')).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/innovaciones/?publicada=true');
  });

  it('filtra por categoría y vuelve a mostrar todas', async () => {
    respond(cases);
    render(<InnovationsView />);
    await screen.findByText('Estaciones de aprendizaje');

    await userEvent.click(screen.getByRole('button', { name: 'Evaluación formativa' }));
    expect(screen.queryByText('Estaciones de aprendizaje')).not.toBeInTheDocument();
    expect(screen.getByText('Retroalimentación entre pares')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Todas' }));
    expect(screen.getByText('Estaciones de aprendizaje')).toBeInTheDocument();
  });

  it('abre el detalle con los pasos en orden', async () => {
    respond(cases);
    render(<InnovationsView />);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Ver detalle: Estaciones de aprendizaje' }),
    );

    const steps = screen.getAllByText(/paso$/).map((item) => item.textContent);
    expect(steps).toEqual(['Primer paso', 'Segundo paso']);
  });

  it('avisa cuando no hay innovaciones publicadas', async () => {
    respond([]);
    render(<InnovationsView />);

    expect(await screen.findByText('Aún no hay innovaciones publicadas.')).toBeInTheDocument();
  });

  it('si la API falla, muestra el error y permite reintentar', async () => {
    respond({ error: 'error', mensaje: 'El servidor falló.', campos: {} }, 500);
    respond(cases);
    render(<InnovationsView />);

    expect(await screen.findByRole('alert')).toHaveTextContent('El servidor falló.');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('Estaciones de aprendizaje')).toBeInTheDocument();
  });
});
