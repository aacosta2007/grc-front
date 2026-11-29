import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import FichaOrdenPage from './FichaOrdenPage';

vi.mock('../services/ordenService', () => ({ getOrden: vi.fn() }));
vi.mock('../components/ficha/TabInformacion', () => ({ default: () => <div>PANEL INFO</div> }));
vi.mock('../components/ficha/TabReparacion', () => ({ default: () => <div>PANEL REP</div> }));
vi.mock('../components/ficha/TabObservaciones', () => ({ default: () => <div>PANEL OBS</div> }));
vi.mock('../components/ficha/TabFotografias', () => ({ default: () => <div>PANEL FOTOS</div> }));
vi.mock('../components/valoracion/ValoracionPanel', () => ({ default: () => <div>PANEL VAL</div> }));
vi.mock('../components/inventario/TabInventario', () => ({ default: () => <div>PANEL INV</div> }));

import * as ordenService from '../services/ordenService';

const ORDEN = {
  id: 2481,
  numero: 2481,
  placa: 'ABC123',
  vehiculoTexto: 'Mazda CX-5 · 2021',
  cliente: { nombre: 'Diana Rojas' },
  estado: 'ACTIVA',
  etapaActual: 'Latonería',
  idEtapaActual: 2,
  diasEnEtapa: 6,
  alerta: 'critico',
  fechaEntregaEstimada: '2026-11-24',
};

const matchMediaOriginal = window.matchMedia;
const simularPantalla = (movil) => {
  window.matchMedia = vi.fn((query) => ({
    matches: movil,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
};

afterEach(() => {
  window.matchMedia = matchMediaOriginal;
  vi.clearAllMocks();
});

function pintar(ruta = '/ficha/2481') {
  ordenService.getOrden.mockResolvedValue(ORDEN);
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route path="/ficha/:idOrden" element={<FichaOrdenPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('FichaOrdenPage', () => {
  it('escritorio: sin ?tab= abre Información y muestra VOLVER A BUSCAR', async () => {
    simularPantalla(false);
    pintar();
    expect(await screen.findByText('PANEL INFO')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Información' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: '← VOLVER A BUSCAR' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'Información',
      'Reparación',
      'Inventario',
      'Valoración',
      'Observaciones',
      'Fotografías',
    ]);
  });

  it('móvil: sin ?tab= abre Reparación, primera pestaña, con chip de estado crítico', async () => {
    simularPantalla(true);
    pintar();
    expect(await screen.findByText('PANEL REP')).toBeInTheDocument();
    const tabs = screen.getAllByRole('tab');
    expect(tabs[0]).toHaveTextContent('Reparación');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'ficha-tab-rep');
    expect(screen.queryByRole('button', { name: '← VOLVER A BUSCAR' })).not.toBeInTheDocument();
    expect(screen.getByText('Latonería · 6 DÍAS · CRÍTICO')).toHaveClass('is-critico');
    expect(screen.getByText('ENTREGA 24 NOV')).toBeInTheDocument();
  });

  it('móvil: respeta ?tab= y cambia de pestaña con clic y flechas', async () => {
    simularPantalla(true);
    pintar('/ficha/2481?tab=obs');
    expect(await screen.findByText('PANEL OBS')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Fotos' }));
    expect(screen.getByText('PANEL FOTOS')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Fotos' }), { key: 'Home' });
    expect(screen.getByText('PANEL REP')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Reparación' }), { key: 'ArrowRight' });
    expect(screen.getByText('PANEL INV')).toBeInTheDocument();
  });
});
