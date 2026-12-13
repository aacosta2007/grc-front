import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../services/ordenService', () => ({ getOrden: vi.fn() }));
vi.mock('../../services/valoracionService', () => ({ getValoracion: vi.fn(), marcarCargadaCesvi: vi.fn(), getImagenBlob: vi.fn() }));

import * as ordenService from '../../services/ordenService';
import * as valoracionService from '../../services/valoracionService';
import ValoracionPanel from './ValoracionPanel';

const base = { id: 18, numero: 18, placa: 'MKR472', vehiculoTexto: 'Mazda CX-30', cliente: { nombre: 'Valentina' } };
const valoracion = {
  id: 10,
  idOrden: 18,
  descripcion: 'Golpe frontal',
  detalles: [{ id: 1, pieza: 'Capó', accion: 'REPARAR', gravedad: 'MEDIA', cantidad: 1 }],
  imagenes: [],
  cargadaCesvi: false,
  usuario: 'Adrian',
  creadaAt: '2026-10-31T10:00:00',
};

const matchMediaOriginal = window.matchMedia;
beforeEach(() => {
  window.matchMedia = vi.fn((query) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => {
  window.matchMedia = matchMediaOriginal;
  vi.clearAllMocks();
});

const montar = (orden, v) => {
  ordenService.getOrden.mockResolvedValue(orden);
  valoracionService.getValoracion.mockResolvedValue(v);
  return render(
    <MemoryRouter>
      <ValoracionPanel idOrden={18} />
    </MemoryRouter>,
  );
};

describe('ValoracionPanel · orden que ya no admite cambios', () => {
  it('orden activa: muestra EDITAR HOJA', async () => {
    montar({ ...base, estado: 'ACTIVA' }, valoracion);
    expect(await screen.findByRole('button', { name: 'EDITAR HOJA' })).toBeInTheDocument();
  });

  it('orden cerrada (entregada): la hoja se ve pero sin EDITAR HOJA', async () => {
    montar({ ...base, estado: 'CERRADA', fechaEntregaReal: '2026-12-13' }, valoracion);
    expect(await screen.findByRole('region', { name: 'Hoja de valoración' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'EDITAR HOJA' })).not.toBeInTheDocument();
  });

  it('orden cancelada sin valoración: no ofrece CREAR HOJA', async () => {
    montar({ ...base, estado: 'CANCELADA' }, null);
    expect(await screen.findByText(/ya no admite cambios/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /CREAR HOJA/ })).not.toBeInTheDocument();
  });
});
