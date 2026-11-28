import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('../services/valoracionService', () => ({
  getConteo: vi.fn(),
  getOrdenesPorFiltro: vi.fn(),
  getValoracion: vi.fn(),
}));
vi.mock('../services/ordenService', () => ({ buscarOrdenPorPlaca: vi.fn() }));

import * as valoracionService from '../services/valoracionService';
import ValoracionPage from './ValoracionPage';
import { FILTROS_VALORACION } from '../utils/constants';

const filas = [
  { id: 2481, numero: 2481, placa: 'ABC123', vehiculoTexto: 'Mazda 3 2020', cliente: { nombre: 'Carlos Pérez' }, estadoValoracion: FILTROS_VALORACION.SIN_VALORAR },
];

const matchMediaOriginal = window.matchMedia;
const simularPantalla = (movil) => {
  window.matchMedia = vi.fn((query) => ({ matches: movil, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
};

function Ubicacion() {
  const l = useLocation();
  return <div data-testid="ubicacion">{l.pathname + l.search}</div>;
}

const pintar = (ruta = '/valoracion?filtro=Sin%20valorar') =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route path="/valoracion" element={<ValoracionPage />} />
        <Route path="/valoracion/:id" element={<div>Hoja</div>} />
      </Routes>
      <Ubicacion />
    </MemoryRouter>
  );

beforeEach(() => {
  valoracionService.getConteo.mockResolvedValue({ [FILTROS_VALORACION.SIN_VALORAR]: 1, [FILTROS_VALORACION.SIN_CARGAR]: 4, [FILTROS_VALORACION.CARGADAS]: 7 });
  valoracionService.getOrdenesPorFiltro.mockResolvedValue(filas);
});
afterEach(() => {
  window.matchMedia = matchMediaOriginal;
  vi.clearAllMocks();
});

describe('ValoracionPage · móvil', () => {
  beforeEach(() => simularPantalla(true));

  it('muestra esqueletos al cargar y luego tarjetas con la acción a ancho completo', async () => {
    pintar();
    expect(screen.getAllByRole('status')[0]).toHaveAttribute('aria-busy', 'true');

    const tarjeta = (await screen.findByText('ABC-123')).closest('article');
    expect(tarjeta.style.borderLeftColor).toBe('var(--red)');
    expect(within(tarjeta).getByText('SIN VALORAR')).toBeInTheDocument();
    expect(within(tarjeta).getByText('Mazda 3 2020')).toBeInTheDocument();
    expect(within(tarjeta).getByText('Carlos Pérez')).toBeInTheDocument();
    expect(within(tarjeta).getByText('N.º 2481')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    fireEvent.click(within(tarjeta).getByRole('button', { name: 'CREAR HOJA →' }));
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/valoracion/2481');
  });

  it('filtra con chips que muestran el conteo y cambian ?filtro=', async () => {
    pintar();
    const chips = screen.getByRole('group', { name: 'Filtrar por estado de valoración' });
    const pendiente = await within(chips).findByRole('button', { name: /PENDIENTE CESVI\s*4/ });
    expect(within(chips).getByRole('button', { name: /SIN VALORAR/ })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(pendiente);
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('filtro=Sin+cargar+a+CESVI');
    expect(valoracionService.getOrdenesPorFiltro).toHaveBeenLastCalledWith(FILTROS_VALORACION.SIN_CARGAR);
  });
});

describe('ValoracionPage · escritorio', () => {
  it('mantiene la tabla y los botones de filtro', async () => {
    pintar();
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sin valorar · 1' })).toBeInTheDocument();
  });
});
