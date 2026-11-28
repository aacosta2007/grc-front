import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import AvisosPage from './AvisosPage';
import * as dashboardService from '../services/dashboardService';

vi.mock('../services/dashboardService', () => ({
  getResumenDashboard: vi.fn(),
  getOrdenesPorAviso: vi.fn(),
}));

const RESUMEN = { enTaller: 12, fuera: 4, criticos: 2, vencidos: 1, proximos: 3, enProceso: 6 };
const ORDENES = [
  {
    id: 2481,
    placa: 'ABC123',
    siniestro: 'SIN-7781',
    fechaEntregaEstimada: '2026-12-07T12:00:00.000Z',
    etapaActual: 'Latonería',
    alerta: 'critico',
    diasEnTaller: 9,
  },
  { id: 2490, placa: 'XYZ987', siniestro: null, fechaEntregaEstimada: null, etapaActual: null, alerta: 'normal', diasEnTaller: null },
];

const matchMediaOriginal = window.matchMedia;
const simularPantalla = (movil) => {
  window.matchMedia = vi.fn((query) => ({
    matches: movil,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
};

function Ruta() {
  const { pathname } = useLocation();
  return <div data-testid="ruta">{pathname}</div>;
}

function pintar(ruta = '/alertas/avisos/critico') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route path="/alertas/avisos/:tipo" element={<AvisosPage />} />
        <Route path="*" element={<Ruta />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  dashboardService.getResumenDashboard.mockResolvedValue(RESUMEN);
  dashboardService.getOrdenesPorAviso.mockResolvedValue(ORDENES);
});
afterEach(() => {
  window.matchMedia = matchMediaOriginal;
  vi.clearAllMocks();
});

describe('AvisosPage · móvil', () => {
  beforeEach(() => simularPantalla(true));

  it('muestra esqueleto mientras carga', () => {
    dashboardService.getOrdenesPorAviso.mockReturnValue(new Promise(() => {}));
    pintar();
    expect(screen.getByText('Cargando avisos…')).toBeInTheDocument();
  });

  it('chips de tipo con conteo que navegan por ruta', async () => {
    pintar();
    const grupo = screen.getByRole('group', { name: 'Tipo de aviso' });
    const activo = within(grupo).getByRole('button', { name: /Críticos/ });
    expect(activo).toHaveAttribute('aria-pressed', 'true');
    expect(await within(grupo).findByRole('button', { name: /En proceso\s*6/ })).toBeInTheDocument();
    fireEvent.click(within(grupo).getByRole('button', { name: /Vencidos/ }));
    expect(dashboardService.getOrdenesPorAviso).toHaveBeenLastCalledWith('vencido');
    expect(within(grupo).getByRole('button', { name: /Vencidos/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('tarjetas con datos, sin botón de volver duplicado', async () => {
    pintar();
    const tarjeta = await screen.findByRole('article', { name: /ABC-123/ });
    expect(tarjeta).toHaveTextContent('N.º 2481');
    expect(tarjeta).toHaveTextContent('Latonería');
    expect(tarjeta).toHaveTextContent('SIN-7781');
    expect(tarjeta).toHaveTextContent('9 DÍAS EN TALLER');
    expect(screen.getByText('2 AVISOS')).toBeInTheDocument();
    expect(screen.getByRole('article', { name: /XYZ-987/ })).toHaveTextContent('Sin ingreso al taller');
    expect(screen.queryByRole('button', { name: /VOLVER A ALERTAS/ })).not.toBeInTheDocument();
  });

  it('el switch "Visto" no abre la ficha; el área de datos sí', async () => {
    pintar();
    const tarjeta = await screen.findByRole('article', { name: /ABC-123/ });
    const visto = within(tarjeta).getByRole('switch', { name: 'Visto' });
    expect(visto).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(visto);
    expect(visto).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByTestId('ruta')).not.toBeInTheDocument();
    fireEvent.click(within(tarjeta).getByRole('button', { name: /ABC-123/ }));
    expect(screen.getByTestId('ruta')).toHaveTextContent('/ficha/2481');
  });

  it('estado vacío y error', async () => {
    dashboardService.getOrdenesPorAviso.mockResolvedValueOnce([]);
    const { unmount } = pintar();
    expect(await screen.findByText('SIN AVISOS EN ESTE GRUPO')).toBeInTheDocument();
    unmount();
    dashboardService.getOrdenesPorAviso.mockRejectedValueOnce(new Error('Falló la carga'));
    pintar();
    expect(await screen.findByRole('alert')).toHaveTextContent('Falló la carga');
  });

  it('tipo inválido redirige a Alertas', () => {
    pintar('/alertas/avisos/otro');
    expect(screen.getByTestId('ruta')).toHaveTextContent('/alertas');
  });
});

describe('AvisosPage · escritorio', () => {
  beforeEach(() => simularPantalla(false));

  it('mantiene pestañas, volver y filas', async () => {
    pintar();
    expect(screen.getByRole('button', { name: /VOLVER A ALERTAS/ })).toBeInTheDocument();
    expect(await screen.findByText('Total avisos')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Tipo de aviso' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Marcar como visto' })).toHaveLength(2);
  });
});
