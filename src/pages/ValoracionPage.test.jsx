import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('../services/valoracionService', () => ({
  getConteo: vi.fn(),
  getOrdenesPorFiltro: vi.fn(),
  getValoracion: vi.fn(),
}));
vi.mock('../services/ordenService', () => ({ getOrdenesDePlaca: vi.fn() }));

import * as valoracionService from '../services/valoracionService';
import * as ordenService from '../services/ordenService';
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

// ───────── Búsqueda por placa: ficha resumen antes de la hoja ─────────
const ordenDePlaca = (id, extra = {}) => ({
  id,
  numero: id,
  placa: 'ABC123',
  vehiculo: { marca: 'Mazda', modelo: '3', anio: 2020, color: 'Rojo' },
  vehiculoTexto: 'Mazda 3 · 2020',
  cliente: { nombre: 'Carlos Pérez', celular: '+573001112233' },
  estado: 'ACTIVA',
  entregada: false,
  fechaEntregaReal: null,
  alerta: 'normal',
  diasEnTaller: 3,
  fechaCreacion: '2026-12-01T10:00:00',
  ...extra,
});
const hojaGuardada = (cargadaCesvi = false) => ({
  id: 5,
  detalles: [{ id: 1, pieza: 'Capó', accion: 'REPARAR', gravedad: 'LEVE', cantidad: 1 }],
  imagenes: [{ id: 1 }, { id: 2 }],
  cargadaCesvi,
});

const buscarPlaca = async (placa = 'ABC123') => {
  pintar();
  await screen.findByRole('table');
  fireEvent.change(screen.getByLabelText('Placa del vehículo'), { target: { value: placa } });
  fireEvent.click(screen.getByRole('button', { name: 'BUSCAR' }));
};

describe('ValoracionPage · buscar por placa', () => {
  it('sin valoración muestra la ficha y CREAR VALORACIÓN, sin navegar directo a la hoja', async () => {
    ordenService.getOrdenesDePlaca.mockResolvedValue([ordenDePlaca(2481)]);
    valoracionService.getValoracion.mockResolvedValue(null);
    await buscarPlaca();

    const crear = await screen.findByRole('button', { name: 'CREAR VALORACIÓN' });
    expect(ordenService.getOrdenesDePlaca).toHaveBeenCalledWith('ABC123');
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/valoracion?filtro');
    expect(screen.getByText('ABC-123')).toBeInTheDocument();
    expect(screen.getByText('SIN VALORAR')).toBeInTheDocument();
    expect(screen.getByText('Carlos Pérez')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'VER HOJA' })).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    fireEvent.click(crear);
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/valoracion/2481');
  });

  it('con valoración ofrece VER HOJA y EDITAR (?editar=1)', async () => {
    ordenService.getOrdenesDePlaca.mockResolvedValue([ordenDePlaca(2481)]);
    valoracionService.getValoracion.mockResolvedValue(hojaGuardada());
    await buscarPlaca();

    expect(await screen.findByText('PENDIENTE CESVI')).toBeInTheDocument();
    expect(screen.getByText('1 pieza · 2 fotos')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'CREAR VALORACIÓN' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'EDITAR' }));
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/valoracion/2481?editar=1');
  });

  it('VER HOJA abre la hoja de la orden', async () => {
    ordenService.getOrdenesDePlaca.mockResolvedValue([ordenDePlaca(2481)]);
    valoracionService.getValoracion.mockResolvedValue(hojaGuardada(true));
    await buscarPlaca();

    expect(await screen.findByText('EN CESVI')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'VER HOJA' }));
    expect(screen.getByTestId('ubicacion')).toHaveTextContent(/^\/valoracion\/2481$/);
  });

  it('con varias órdenes muestra una ficha por cada una; crear y editar solo en las activas sin entregar', async () => {
    ordenService.getOrdenesDePlaca.mockResolvedValue([
      ordenDePlaca(2470, { estado: 'CERRADA', entregada: true, fechaEntregaReal: '2026-11-20' }),
      ordenDePlaca(2481),
      ordenDePlaca(2490),
      ordenDePlaca(2460, { estado: 'CERRADA', entregada: true, fechaEntregaReal: '2026-10-02' }),
    ]);
    valoracionService.getValoracion.mockImplementation(async (id) => (id === 2481 || id === 2470 ? hojaGuardada() : null));
    await buscarPlaca();

    expect(await screen.findByText('4 ÓRDENES PARA ABC-123')).toBeInTheDocument();
    expect(valoracionService.getValoracion).toHaveBeenCalledTimes(4);
    // Primero las activas (más reciente arriba), luego las cerradas
    const numeros = screen.getAllByText(/^N\.º \d+$/).map((n) => n.textContent);
    expect(numeros).toEqual(['N.º 2490', 'N.º 2481', 'N.º 2470', 'N.º 2460']);

    // Activas: 2490 sin hoja (crear) y 2481 con hoja (ver y editar)
    expect(screen.getAllByRole('button', { name: 'CREAR VALORACIÓN' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'EDITAR' })).toHaveLength(1);
    // Cerradas: 2470 con hoja solo se puede ver; 2460 sin hoja no ofrece crear
    expect(screen.getAllByRole('button', { name: 'VER HOJA' })).toHaveLength(2);
    expect(screen.getByText('Sin hoja de valoración. La orden ya no admite valorarse.')).toBeInTheDocument();
    expect(screen.getAllByText('ENTREGADA')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'CREAR VALORACIÓN' }));
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/valoracion/2490');
  });

  it('descarta las canceladas, muestra SIN RESULTADOS y vuelve a buscar', async () => {
    ordenService.getOrdenesDePlaca.mockResolvedValue([ordenDePlaca(2481, { estado: 'CANCELADA' })]);
    await buscarPlaca();
    expect(await screen.findByText('SIN RESULTADOS')).toBeInTheDocument();
    expect(valoracionService.getValoracion).not.toHaveBeenCalled();

    ordenService.getOrdenesDePlaca.mockResolvedValue([ordenDePlaca(2481)]);
    valoracionService.getValoracion.mockResolvedValue(null);
    fireEvent.click(screen.getByRole('button', { name: 'BUSCAR' }));
    fireEvent.click(await screen.findByRole('button', { name: '← VOLVER A BUSCAR' }));
    expect(screen.queryByRole('button', { name: 'CREAR VALORACIÓN' })).not.toBeInTheDocument();
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });
});
