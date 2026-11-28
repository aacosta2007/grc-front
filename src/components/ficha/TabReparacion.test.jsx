import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import TabReparacion from './TabReparacion';

vi.mock('../../services/ordenService', () => ({
  getHistorialEtapas: vi.fn(),
  marcarIngresoCotizar: vi.fn(),
  marcarIngresoReparacion: vi.fn(),
  marcarDiasEstimados: vi.fn(),
}));
vi.mock('../StageChangeModal', () => ({
  default: ({ etapaDestino }) => <div data-testid="stage-modal">CAMBIO A {etapaDestino.nombre}</div>,
}));
vi.mock('./ObservacionModal', () => ({
  default: ({ tipo, etapa }) => (
    <div data-testid="obs-modal">
      OBS {tipo} {etapa ? etapa.nombre : ''}
    </div>
  ),
}));
vi.mock('./EntregaModal', () => ({ default: () => <div data-testid="entrega-modal">ENTREGA</div> }));

import * as ordenService from '../../services/ordenService';

const ORDEN = {
  id: 2481,
  placa: 'ABC123',
  estado: 'ACTIVA',
  etapaActual: 'Latonería',
  idEtapaActual: 2,
  diasEnEtapa: 6,
  alerta: 'critico',
  fechaIngresoCotizar: '2026-11-11',
  fechaIngresoReparacion: '2026-11-13',
  diasEstimadoEntrega: 10,
  fechaEntregaEstimada: '2026-11-24',
  etapasVisitadas: [1, 2],
};

const HISTORIAL = [
  { idEtapa: 1, fechaInicio: '2026-11-13', fechaFin: '2026-11-16', tecnico: { nombre: 'Andrés Villalba' } },
  { idEtapa: 2, fechaInicio: '2026-11-16', fechaFin: null, tecnico: { nombre: 'Mónica Salazar' } },
];

const matchMediaOriginal = window.matchMedia;
beforeEach(() => {
  window.matchMedia = vi.fn((query) => ({
    matches: true,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  ordenService.getHistorialEtapas.mockResolvedValue(HISTORIAL);
});
afterEach(() => {
  window.matchMedia = matchMediaOriginal;
  vi.clearAllMocks();
});

describe('TabReparacion (móvil)', () => {
  it('pinta la línea de tiempo y las fechas registradas', async () => {
    render(<TabReparacion orden={ORDEN} onOrdenChange={() => {}} />);
    const lista = await screen.findByRole('list', { name: 'Proceso de reparación' });
    const items = within(lista).getAllByRole('listitem');
    expect(items).toHaveLength(10); // 9 etapas de reparación + Entregado
    expect(items[0].dataset.estado).toBe('completada');
    expect(items[1].dataset.estado).toBe('actual');
    expect(within(items[1]).getByText('EN CURSO · 6 días')).toBeInTheDocument();
    expect(items[2].dataset.estado).toBe('pendiente');
    expect(screen.getAllByText('REGISTRADA')).toHaveLength(3);
  });

  it('OBSERVACIÓN de la barra abre ObservacionModal de la etapa en curso', async () => {
    render(<TabReparacion orden={ORDEN} onOrdenChange={() => {}} />);
    await screen.findByRole('list', { name: 'Proceso de reparación' });
    fireEvent.click(screen.getByRole('button', { name: /OBSERVACIÓN/ }));
    expect(screen.getByTestId('obs-modal')).toHaveTextContent('OBS ETAPA Latonería');
  });

  it('CAMBIAR ETAPA abre la hoja de destinos y luego StageChangeModal', async () => {
    render(<TabReparacion orden={ORDEN} onOrdenChange={() => {}} />);
    await screen.findByRole('list', { name: 'Proceso de reparación' });
    fireEvent.click(screen.getByRole('button', { name: /CAMBIAR ETAPA/ }));
    const hoja = screen.getByRole('dialog', { name: 'Mover ABC123' });
    // Visitadas bloqueadas con texto, no solo deshabilitadas
    expect(within(hoja).getByRole('button', { name: /Desarme/ })).toBeDisabled();
    expect(within(hoja).getByText('YA VISITADA · BLOQUEADA')).toBeInTheDocument();
    expect(within(hoja).getByText('ETAPA ACTUAL')).toBeInTheDocument();
    fireEvent.click(within(hoja).getByRole('button', { name: /Pintura/ }));
    expect(screen.getByTestId('stage-modal')).toHaveTextContent('CAMBIO A Pintura');
    expect(screen.queryByRole('dialog', { name: 'Mover ABC123' })).not.toBeInTheDocument();
  });

  it('"Mover aquí" de una etapa pendiente abre StageChangeModal directamente', async () => {
    render(<TabReparacion orden={ORDEN} onOrdenChange={() => {}} />);
    await screen.findByRole('list', { name: 'Proceso de reparación' });
    fireEvent.click(screen.getByRole('button', { name: 'MOVER AQUÍ: Bancada' }));
    expect(screen.getByTestId('stage-modal')).toHaveTextContent('CAMBIO A Bancada');
  });

  it('si solo queda la entrega, CAMBIAR ETAPA abre EntregaModal', async () => {
    const todas = { ...ORDEN, idEtapaActual: 9, etapaActual: 'Listo para entregar', etapasVisitadas: [1, 2, 3, 4, 5, 6, 7, 8, 9] };
    render(<TabReparacion orden={todas} onOrdenChange={() => {}} />);
    await screen.findByRole('list', { name: 'Proceso de reparación' });
    fireEvent.click(screen.getByRole('button', { name: /CAMBIAR ETAPA/ }));
    expect(screen.getByTestId('entrega-modal')).toBeInTheDocument();
  });

  it('sin ingreso al taller la barra no permite cambiar de etapa', async () => {
    const sinTaller = { ...ORDEN, fechaIngresoReparacion: null, idEtapaActual: null, etapaActual: null, etapasVisitadas: [] };
    render(<TabReparacion orden={sinTaller} onOrdenChange={() => {}} />);
    await screen.findByRole('list', { name: 'Proceso de reparación' });
    expect(screen.getByRole('button', { name: /CAMBIAR ETAPA/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /OBSERVACIÓN/ }));
    expect(screen.getByTestId('obs-modal')).toHaveTextContent('OBS INGRESO_COTIZAR');
  });
});
