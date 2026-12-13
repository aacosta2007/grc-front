import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('../../services/valoracionService', () => ({
  marcarCargadaCesvi: vi.fn(),
  getImagenBlob: vi.fn(),
}));
vi.mock('../../utils/valoracionExport', async (importOriginal) => ({
  ...(await importOriginal()),
  generarZipFotos: vi.fn(),
}));
// El PDF sale de la misma hoja del DOM
vi.mock('../../utils/pdfHoja', async (importOriginal) => ({
  ...(await importOriginal()),
  descargarHojaPdf: vi.fn(),
}));

import * as valoracionService from '../../services/valoracionService';
import { generarZipFotos } from '../../utils/valoracionExport';
import { descargarHojaPdf } from '../../utils/pdfHoja';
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

const createOriginal = URL.createObjectURL;
const revokeOriginal = URL.revokeObjectURL;

afterEach(() => {
  window.matchMedia = matchMediaOriginal;
  URL.createObjectURL = createOriginal;
  URL.revokeObjectURL = revokeOriginal;
  vi.clearAllMocks();
});

describe('ValoracionPdfView · móvil', () => {
  beforeEach(() => simularPantalla(true));

  it('estado CESVI compacto, DESCARGAR PDF, VER FOTOS y la misma hoja escalada (sin lista de piezas)', async () => {
    const { container } = render(<ValoracionPdfView orden={orden} valoracion={valoracion} onEditar={vi.fn()} onActualizado={vi.fn()} onBack={vi.fn()} />);

    const estado = screen.getByRole('region', { name: 'CESVI Colombia' });
    expect(within(estado).getByText('PENDIENTE DE CARGA A CESVI')).toBeInTheDocument();
    expect(within(estado).getByText('3 PIEZAS')).toBeInTheDocument();
    expect(estado.style.borderColor).toBe('var(--accent)');
    // Sin título ni "volver" propios: los pinta el AppBar
    expect(screen.queryByRole('button', { name: /VOLVER ATRÁS/ })).not.toBeInTheDocument();
    // Ni la lista "Piezas" ni las tarjetas: la hoja carta
    expect(screen.queryByRole('region', { name: 'Piezas' })).not.toBeInTheDocument();
    expect(container.querySelectorAll('article.hvd-sheet')).toHaveLength(1);
    expect(container.querySelector('.hvd-movil')).toBeNull();
    expect(screen.getByText('TOCA LA HOJA PARA AMPLIAR')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /IMPRIMIR/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'DESCARGAR PDF' }));
    await waitFor(() => expect(descargarHojaPdf).toHaveBeenCalledWith(expect.any(HTMLElement), 'valoracion-XXX123-N17.pdf'));
    expect(descargarHojaPdf.mock.calls[0][0].querySelector('article.hvd-sheet')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'VER FOTOS (1)' })).toBeEnabled();
  });

  it('⋯ tiene EDITAR HOJA y el ZIP de fotos; tocar la hoja abre el visor', () => {
    const onEditar = vi.fn();
    render(<ValoracionPdfView orden={orden} valoracion={valoracion} onEditar={onEditar} onActualizado={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Más acciones de la valoración' }));
    fireEvent.click(screen.getByRole('button', { name: 'DESCARGAR ZIP DE FOTOS (1)' }));
    expect(generarZipFotos).toHaveBeenCalledWith(orden, valoracion);
    fireEvent.click(screen.getByRole('button', { name: 'Más acciones de la valoración' }));
    fireEvent.click(screen.getByRole('button', { name: 'EDITAR HOJA' }));
    expect(onEditar).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Ampliar la hoja de valoración XXX-123' }));
    const visor = screen.getByRole('dialog', { name: 'HOJA DE VALORACIÓN · XXX-123' });
    expect(within(visor).getByRole('button', { name: 'PDF' })).toBeInTheDocument();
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
  it('la hoja (hasta 100 %, se ajusta al ancho) con el panel: PDF, fotos, ZIP, pantalla completa, editar, CESVI e historial', () => {
    const { container } = render(<ValoracionPdfView orden={orden} valoracion={valoracion} onEditar={vi.fn()} onActualizado={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByRole('button', { name: '← VOLVER ATRÁS' })).toBeInTheDocument();
    expect(Number(container.querySelector('.hoja-esc-marco').dataset.escala)).toBeLessThanOrEqual(1);
    ['DESCARGAR PDF', 'VER FOTOS (1)', 'DESCARGAR ZIP DE FOTOS (1)', 'PANTALLA COMPLETA', 'EDITAR HOJA', 'MARCAR COMO CARGADA A CESVI'].forEach((nombre) =>
      expect(screen.getByRole('button', { name: nombre })).toBeInTheDocument()
    );
    expect(screen.queryByRole('button', { name: /IMPRIMIR/ })).not.toBeInTheDocument();
    expect(screen.getByText('HISTORIAL')).toBeInTheDocument();
  });

  it('VER FOTOS pide las fotos solo al abrir el visor', async () => {
    valoracionService.getImagenBlob.mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }));
    URL.createObjectURL = vi.fn(() => 'blob:v');
    URL.revokeObjectURL = vi.fn();
    render(<ValoracionPdfView orden={orden} valoracion={valoracion} onEditar={vi.fn()} onActualizado={vi.fn()} />);
    expect(valoracionService.getImagenBlob).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'VER FOTOS (1)' }));
    expect(screen.getByRole('dialog', { name: 'FOTOS DE LA VALORACIÓN' })).toBeInTheDocument();
    await waitFor(() => expect(valoracionService.getImagenBlob).toHaveBeenCalledWith(9));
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
