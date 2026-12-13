import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../../utils/pdfHoja', async (importOriginal) => ({
  ...(await importOriginal()),
  descargarHojaPdf: vi.fn(),
}));

import { descargarHojaPdf } from '../../utils/pdfHoja';
import VisorHoja from './VisorHoja';

const pintar = (props = {}) =>
  render(
    <VisorHoja titulo="HOJA DE INVENTARIO · N.º 4" nombreArchivo="inventario-ABC123-N4.pdf" onCerrar={vi.fn()} {...props}>
      <article aria-label="Hoja de prueba">hoja</article>
    </VisorHoja>
  );

const matchMediaOriginal = window.matchMedia;
afterEach(() => {
  window.matchMedia = matchMediaOriginal;
  vi.clearAllMocks();
});

describe('VisorHoja', () => {
  it('pantalla completa con la hoja, zoom − / % / + y AJUSTAR', () => {
    pintar();
    const visor = screen.getByRole('dialog', { name: 'HOJA DE INVENTARIO · N.º 4' });
    expect(visor).toContainElement(screen.getByRole('article', { name: 'Hoja de prueba' }));
    expect(screen.getByText('100%')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Aumentar zoom' }));
    expect(screen.getByText('125%')).toBeInTheDocument();
    expect(document.querySelector('.visor-marco').style.width).toBe('1020px');
    fireEvent.click(screen.getByRole('button', { name: 'Reducir zoom' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reducir zoom' }));
    expect(screen.getByText('75%')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'AJUSTAR' }));
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('el zoom tiene tope: 25 % y 250 %', () => {
    pintar();
    const menos = screen.getByRole('button', { name: 'Reducir zoom' });
    for (let i = 0; i < 10; i += 1) fireEvent.click(menos);
    expect(screen.getByText('25%')).toBeInTheDocument();
    expect(menos).toBeDisabled();
    const mas = screen.getByRole('button', { name: 'Aumentar zoom' });
    for (let i = 0; i < 12; i += 1) fireEvent.click(mas);
    expect(screen.getByText('250%')).toBeInTheDocument();
    expect(mas).toBeDisabled();
  });

  it('CERRAR y Escape cierran; el área admite pellizcar', () => {
    const onCerrar = vi.fn();
    pintar({ onCerrar });
    expect(screen.getByTestId('visor-area')).toHaveClass('visor-area');
    fireEvent.click(screen.getByRole('button', { name: 'CERRAR' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCerrar).toHaveBeenCalledTimes(2);
  });

  it('DESCARGAR PDF desde la hoja del visor; deshabilitado mientras faltan las firmas', async () => {
    const { rerender } = pintar({ pdfListo: false });
    expect(screen.getByRole('button', { name: 'DESCARGAR PDF' })).toBeDisabled();
    rerender(
      <VisorHoja titulo="HOJA DE INVENTARIO · N.º 4" nombreArchivo="inventario-ABC123-N4.pdf" onCerrar={vi.fn()}>
        <article aria-label="Hoja de prueba">hoja</article>
      </VisorHoja>
    );
    fireEvent.click(screen.getByRole('button', { name: 'DESCARGAR PDF' }));
    await waitFor(() => expect(descargarHojaPdf).toHaveBeenCalledWith(expect.any(HTMLElement), 'inventario-ABC123-N4.pdf'));
    expect(descargarHojaPdf.mock.calls[0][0].querySelector('article')).not.toBeNull();
  });

  it('en celular el botón es "PDF" y los controles van al pie', () => {
    window.matchMedia = vi.fn((query) => ({ matches: true, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
    pintar();
    expect(screen.getByRole('button', { name: 'PDF' }).closest('footer')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'DESCARGAR PDF' })).not.toBeInTheDocument();
  });
});
