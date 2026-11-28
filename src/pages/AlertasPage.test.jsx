import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import AlertasPage from './AlertasPage';
import * as dashboardService from '../services/dashboardService';

vi.mock('../services/dashboardService', () => ({
  getResumenDashboard: vi.fn(),
  getMovimientosRecientes: vi.fn(),
  getCargaPorEtapa: vi.fn(),
}));

const RESUMEN = { enTaller: 12, ingresosHoy: 1, fuera: 4, criticos: 2, vencidos: 1, proximos: 3, enProceso: 6 };
const hace = (min) => new Date(Date.now() - min * 60000).toISOString();
const MOVS = Array.from({ length: 7 }, (_, i) => ({
  id: i + 1,
  idOrden: i === 6 ? null : 2480 + i,
  placa: `ABC12${i}`,
  texto: `Movimiento ${i + 1}`,
  fecha: hace(i * 10),
}));
const CARGA = [
  { etapa: 'Latonería', n: 2 },
  { etapa: 'Pintura', n: 1 },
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

function pintar() {
  return render(
    <MemoryRouter initialEntries={['/alertas']}>
      <Routes>
        <Route path="/alertas" element={<AlertasPage />} />
        <Route path="*" element={<Ruta />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  dashboardService.getResumenDashboard.mockResolvedValue(RESUMEN);
  dashboardService.getMovimientosRecientes.mockResolvedValue(MOVS);
  dashboardService.getCargaPorEtapa.mockResolvedValue(CARGA);
});
afterEach(() => {
  window.matchMedia = matchMediaOriginal;
  vi.clearAllMocks();
});

describe('AlertasPage · móvil', () => {
  beforeEach(() => simularPantalla(true));

  it('muestra esqueleto mientras carga', () => {
    dashboardService.getResumenDashboard.mockReturnValue(new Promise(() => {}));
    pintar();
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Cargando alertas…')).toBeInTheDocument();
  });

  it('KPIs y alertas tocables sin la frase de ayuda', async () => {
    pintar();
    const taller = await screen.findByRole('button', { name: /EN TALLER\s*12/ });
    expect(taller).toHaveTextContent('+1 HOY');
    expect(screen.queryByText(/Clic en una tarjeta/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Críticos/ }));
    expect(screen.getByTestId('ruta')).toHaveTextContent('/alertas/avisos/critico');
  });

  it('filas de movimientos abren la ficha y "Ver más" expande', async () => {
    pintar();
    const fila = await screen.findByRole('button', { name: /ABC120/ });
    expect(screen.queryByText('Movimiento 6')).not.toBeInTheDocument();
    const verMas = screen.getByRole('button', { name: 'VER MÁS' });
    expect(verMas).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(verMas);
    expect(screen.getByText('Movimiento 7')).toBeInTheDocument();
    // sin idOrden no es botón
    expect(screen.queryByRole('button', { name: /ABC126/ })).not.toBeInTheDocument();
    fireEvent.click(fila);
    expect(screen.getByTestId('ruta')).toHaveTextContent('/ficha/2480');
  });

  it('"Carga por etapa" es un acordeón plegado con la etapa de más carga', async () => {
    pintar();
    const acordeon = await screen.findByRole('button', { name: /Carga por etapa/ });
    expect(acordeon).toHaveAttribute('aria-expanded', 'false');
    expect(acordeon).toHaveTextContent('Latonería · 2');
    const cuerpo = document.getElementById(acordeon.getAttribute('aria-controls'));
    expect(cuerpo).not.toBeVisible();
    fireEvent.click(acordeon);
    expect(acordeon).toHaveAttribute('aria-expanded', 'true');
    expect(cuerpo).toBeVisible();
    expect(within(cuerpo).getByText('Pintura')).toBeInTheDocument();
  });

  it('muestra el error del servicio', async () => {
    dashboardService.getResumenDashboard.mockRejectedValue(new Error('Sin conexión'));
    pintar();
    expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión');
  });
});

describe('AlertasPage · escritorio', () => {
  beforeEach(() => simularPantalla(false));

  it('mantiene la versión de escritorio', async () => {
    pintar();
    expect(await screen.findByText('VEHÍCULOS EN TALLER')).toBeInTheDocument();
    expect(screen.getByText(/Clic en una tarjeta/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Carga por etapa/ })).not.toBeInTheDocument();
    expect(screen.getByText(/MOSTRANDO 5 DE 7/)).toBeInTheDocument();
  });
});
