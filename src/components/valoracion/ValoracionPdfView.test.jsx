import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('../../services/valoracionService', () => ({
  marcarCargadaCesvi: vi.fn(),
  getImagenBlob: vi.fn(),
}));
vi.mock('../../utils/valoracionExport', async (importOriginal) => ({
  ...(await importOriginal()),
  generarPdfValoracion: vi.fn(),
  generarZipFotos: vi.fn(),
}));

import * as valoracionService from '../../services/valoracionService';
import { generarPdfValoracion } from '../../utils/valoracionExport';
import ValoracionPdfView from './ValoracionPdfView';

const orden = { id: 17, numero: 17, placa: 'XXX123', vehiculoTexto: 'Toyota Supra · 1986', cliente: { nombre: 'Adrian Acosta' } };
const valoracion = {
  id: 5,
  idOrden: 17,
  descripcion: 'Golpe lateral',
  detalles: [
    { id: 1, pieza: 'Farola', accion: 'SUSTITUIR', gravedad: null, cantidad: 1 },
    { id: 2, pieza: 'Capó', accion: 'REPARAR', gravedad: 'MEDIA', cantidad: 1 },
    { id: 3, pieza: 'Paragolpes delantero', accion: 'D/M', gravedad: null, cantidad: 1 },
  ],
  imagenes: [{ id: 9, nombre: 'a.jpg' }],
  cargadaCesvi: false,
  usuario: 'Laura',
  creadaAt: '2026-11-20T10:00:00',
};

const matchMediaOriginal = window.matchMedia;
const simularPantalla = (movil) => {
  window.matchMedia = vi.fn((query) => ({ matches: movil, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
};

afterEach(() => {
  window.matchMedia = matchMediaOriginal;
  vi.clearAllMocks();
});

describe('ValoracionPdfView · móvil', () => {
  beforeEach(() => simularPantalla(true));

  it('muestra el estado CESVI arriba, acciones en cuadrícula y piezas agrupadas', () => {
    render(<ValoracionPdfView orden={orden} valoracion={valoracion} onEditar={vi.fn()} onActualizado={vi.fn()} onBack={vi.fn()} />);

    const estado = screen.getByRole('region', { name: 'CESVI Colombia' });
    expect(within(estado).getByText('PENDIENTE DE CARGA A CESVI')).toBeInTheDocument();
    expect(estado.style.borderColor).toBe('var(--accent)');
    // Sin título ni "volver" propios: los pinta el AppBar
    expect(screen.queryByRole('button', { name: /VOLVER ATRÁS/ })).not.toBeInTheDocument();

    const acciones = screen.getByRole('group', { name: 'Descargas e impresión' });
    expect(within(acciones).getAllByRole('button')).toHaveLength(4);
    fireEvent.click(within(acciones).getByRole('button', { name: 'DESCARGAR PDF' }));
    expect(generarPdfValoracion).toHaveBeenCalledWith(orden, valoracion);
    expect(within(acciones).getByRole('button', { name: 'ZIP FOTOS (1)' })).toBeEnabled();

    const piezas = screen.getByRole('region', { name: 'Piezas' });
    expect(within(piezas).getByText('SUSTITUIR', { selector: '.val-movil-bloque' })).toBeInTheDocument();
    expect(within(piezas).getByText('REPARAR · MEDIA')).toBeInTheDocument();
    expect(within(piezas).getByText('Ninguna pieza por pintar')).toBeInTheDocument();
    // D/M: bloque propio al final y sin gravedad
    expect(within(piezas).getByText('DESMONTE Y MONTE', { selector: '.val-movil-bloque' })).toBeInTheDocument();
    expect(within(piezas).getByText('D/M')).toBeInTheDocument();
  });

  it('marca la hoja como cargada a CESVI tras confirmar', async () => {
    const cargada = { ...valoracion, cargadaCesvi: true, cargadaCesviAt: '2026-11-22T10:00:00' };
    valoracionService.marcarCargadaCesvi.mockResolvedValue(cargada);
    const onActualizado = vi.fn();
    render(<ValoracionPdfView orden={orden} valoracion={valoracion} onEditar={vi.fn()} onActualizado={onActualizado} />);

    fireEvent.click(screen.getByRole('button', { name: 'MARCAR COMO CARGADA A CESVI' }));
    fireEvent.click(screen.getByRole('button', { name: 'MARCAR CARGADA' }));
    await waitFor(() => expect(onActualizado).toHaveBeenCalledWith(cargada));
    expect(valoracionService.marcarCargadaCesvi).toHaveBeenCalledWith(17);
  });

  it('con la hoja ya cargada pinta el estado en verde y sin botón de marcar', () => {
    render(<ValoracionPdfView orden={orden} valoracion={{ ...valoracion, cargadaCesvi: true }} onEditar={vi.fn()} onActualizado={vi.fn()} />);
    const estado = screen.getByRole('region', { name: 'CESVI Colombia' });
    expect(estado.style.borderColor).toBe('var(--green)');
    expect(screen.queryByRole('button', { name: 'MARCAR COMO CARGADA A CESVI' })).not.toBeInTheDocument();
  });
});

describe('ValoracionPdfView · escritorio', () => {
  it('mantiene la previsualización y el panel de descargas', () => {
    render(<ValoracionPdfView orden={orden} valoracion={valoracion} onEditar={vi.fn()} onActualizado={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByText('Previsualización · hoja.pdf')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '← VOLVER ATRÁS' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Descargas e impresión' })).not.toBeInTheDocument();
  });

  it('la hoja en papel trae el bloque IV · Desmonte y monte con la operación D/M', () => {
    render(<ValoracionPdfView orden={orden} valoracion={valoracion} onEditar={vi.fn()} onActualizado={vi.fn()} onBack={vi.fn()} />);
    const bloque = screen.getAllByRole('region', { name: 'Desmonte y monte' })[0];
    expect(within(bloque).getByRole('heading', { name: 'IV · Desmonte y monte' })).toBeInTheDocument();
    expect(within(bloque).getByText('Paragolpes delantero')).toBeInTheDocument();
    expect(within(bloque).getByText('D/M')).toBeInTheDocument();
    expect(screen.getAllByText('Piezas a desmontar y montar').length).toBeGreaterThan(0);
  });
});
