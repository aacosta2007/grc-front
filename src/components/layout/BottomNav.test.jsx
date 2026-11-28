import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BottomNav from './BottomNav';
import { getResumenDashboard } from '../../services/dashboardService';

vi.mock('../../services/dashboardService', () => ({ getResumenDashboard: vi.fn() }));

const pintar = (rol, ruta = '/alertas') =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <BottomNav rol={rol} onMas={() => {}} />
    </MemoryRouter>
  );

beforeEach(() => {
  getResumenDashboard.mockResolvedValue({ criticos: 3 });
});
afterEach(() => vi.clearAllMocks());

describe('BottomNav', () => {
  it('ADMIN ve Alertas, Tablero, Placa, Valoración y Más', async () => {
    pintar('ADMIN');
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['/alertas', '/backlog', '/ficha', '/valoracion']);
    expect(links.map((l) => l.textContent)).toEqual([expect.stringContaining('Alertas'), 'Tablero', 'Placa', 'Valoración']);
    expect(within(nav).getByRole('button', { name: 'Más' })).toHaveAttribute('aria-expanded', 'false');
    await screen.findByTestId('insignia-criticos');
  });

  it('ASESOR ve los mismos 4 destinos (Usuarios no va en la barra)', async () => {
    pintar('ASESOR', '/backlog');
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' });
    expect(within(nav).getAllByRole('link')).toHaveLength(4);
    expect(within(nav).queryByText('Usuarios')).not.toBeInTheDocument();
    await screen.findByTestId('insignia-criticos');
  });

  it('un rol sin módulos deja solo "Más" y no consulta críticos', () => {
    pintar('TECNICO');
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Más' })).toBeInTheDocument();
    expect(getResumenDashboard).not.toHaveBeenCalled();
  });

  it('marca el destino activo con aria-current, también en sus detalles', async () => {
    pintar('ADMIN', '/ficha/2481');
    expect(screen.getByRole('link', { name: /Placa/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /Alertas/ })).not.toHaveAttribute('aria-current');
    await screen.findByTestId('insignia-criticos');
  });

  it('pinta la insignia con el nº de críticos y lo anuncia en el nombre del enlace', async () => {
    pintar('ADMIN');
    expect(await screen.findByTestId('insignia-criticos')).toHaveTextContent('3');
    expect(screen.getByRole('link', { name: /Alertas, 3 críticos/ })).toBeInTheDocument();
  });

  it('sin críticos no pinta insignia', async () => {
    getResumenDashboard.mockResolvedValue({ criticos: 0 });
    pintar('ADMIN');
    await waitFor(() => expect(getResumenDashboard).toHaveBeenCalled());
    expect(screen.queryByTestId('insignia-criticos')).not.toBeInTheDocument();
  });

  it('si el servicio falla no pinta insignia ni rompe la barra', async () => {
    getResumenDashboard.mockRejectedValue(new Error('red'));
    pintar('ADMIN');
    await waitFor(() => expect(getResumenDashboard).toHaveBeenCalled());
    expect(screen.queryByTestId('insignia-criticos')).not.toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(4);
  });
});
