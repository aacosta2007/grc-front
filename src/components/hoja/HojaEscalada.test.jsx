import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import HojaEscalada from './HojaEscalada';
import { calcularEscala } from '../../utils/pdfHoja';

// ResizeObserver simulado: informa el ancho del contenedor al observarlo
let anchoSimulado = 0;
class ResizeObserverFalso {
  constructor(cb) {
    this.cb = cb;
  }
  observe(el) {
    if (el.classList.contains('hoja-esc')) this.cb([{ target: el, contentRect: { width: anchoSimulado } }]);
  }
  disconnect() {}
}

const Hoja = () => <article aria-label="Hoja de prueba">contenido</article>;
const marco = (container) => container.querySelector('.hoja-esc-marco');

describe('calcularEscala', () => {
  it('escala al ancho disponible sin pasar del máximo', () => {
    expect(calcularEscala(408)).toBe(0.5);
    expect(calcularEscala(2000)).toBe(1);
    expect(calcularEscala(2000, 0.82)).toBe(0.82);
    expect(calcularEscala(0, 0.82)).toBe(0.82); // sin medida
  });
});

describe('HojaEscalada', () => {
  const roOriginal = globalThis.ResizeObserver;
  const matchMediaOriginal = window.matchMedia;
  beforeEach(() => {
    globalThis.ResizeObserver = ResizeObserverFalso;
  });
  afterEach(() => {
    globalThis.ResizeObserver = roOriginal;
    window.matchMedia = matchMediaOriginal;
  });

  it('en un contenedor angosto escala la hoja y reserva el alto escalado', () => {
    anchoSimulado = 408;
    const { container } = render(
      <HojaEscalada>
        <Hoja />
      </HojaEscalada>
    );
    expect(marco(container).dataset.escala).toBe('0.500');
    expect(marco(container).style.width).toBe('408px');
    expect(marco(container).style.height).toBe('528px');
    expect(container.querySelector('.hoja-esc-lienzo').style.transform).toBe('scale(0.5)');
    expect(screen.getByRole('article', { name: 'Hoja de prueba' })).toBeInTheDocument();
  });

  it('en un contenedor ancho no pasa de maxEscala', () => {
    anchoSimulado = 1600;
    const { container } = render(
      <HojaEscalada maxEscala={0.82}>
        <Hoja />
      </HojaEscalada>
    );
    expect(Number(marco(container).dataset.escala)).toBeLessThanOrEqual(0.82);
    expect(marco(container).dataset.escala).toBe('0.820');
  });

  it('sin ResizeObserver (jsdom) funciona con la escala máxima', () => {
    globalThis.ResizeObserver = undefined;
    const { container } = render(
      <HojaEscalada>
        <Hoja />
      </HojaEscalada>
    );
    expect(marco(container).dataset.escala).toBe('1.000');
  });

  it('con onAmpliar la hoja es un botón accesible y en celular muestra la pista', () => {
    window.matchMedia = vi.fn((query) => ({ matches: true, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
    anchoSimulado = 358;
    const onAmpliar = vi.fn();
    render(
      <HojaEscalada onAmpliar={onAmpliar} etiquetaAmpliar="Ampliar la hoja de inventario N.º 4">
        <Hoja />
      </HojaEscalada>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ampliar la hoja de inventario N.º 4' }));
    expect(onAmpliar).toHaveBeenCalled();
    expect(screen.getByText('TOCA LA HOJA PARA AMPLIAR')).toBeInTheDocument();
  });

  it('sin onAmpliar no hay botón ni pista; hojaRef apunta a la hoja sin escalar', () => {
    anchoSimulado = 600;
    const ref = { current: null };
    render(
      <HojaEscalada hojaRef={ref}>
        <Hoja />
      </HojaEscalada>
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByText('TOCA LA HOJA PARA AMPLIAR')).not.toBeInTheDocument();
    expect(ref.current).toHaveClass('hoja-esc-lienzo');
    expect(ref.current.querySelector('article')).not.toBeNull();
  });
});
