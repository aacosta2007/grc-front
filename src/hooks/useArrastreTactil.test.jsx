import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { useRef } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import useArrastreTactil from './useArrastreTactil';

function Demo({ onSoltar, esValido, onTap, activo = true }) {
  const ref = useRef(null);
  const { arrastre, propsArrastrable, suprimirClick } = useArrastreTactil({ activo, contenedorRef: ref, esValido, onSoltar });
  return (
    <div ref={ref}>
      <button
        type="button"
        {...propsArrastrable('ABC123')}
        onClick={() => {
          if (!suprimirClick()) onTap?.();
        }}
      >
        Tarjeta
      </button>
      <section data-destino="Pintura" data-testid="pintura">
        Pintura
      </section>
      <section data-destino="Desarme" data-testid="desarme">
        Desarme
      </section>
      <div data-testid="estado">
        {arrastre ? `${arrastre.item}|${arrastre.sobre}|${arrastre.valido}` : 'reposo'}
      </div>
    </div>
  );
}

const estado = () => screen.getByTestId('estado').textContent;
const abajo = (el, x = 10, y = 10) => fireEvent.pointerDown(el, { clientX: x, clientY: y, pointerId: 1, button: 0, isPrimary: true });
const mover = (x, y = 10) => fireEvent.pointerMove(window, { clientX: x, clientY: y, pointerId: 1 });
const soltar = (x, y = 10) => fireEvent.pointerUp(window, { clientX: x, clientY: y, pointerId: 1 });

describe('useArrastreTactil', () => {
  let vibrate;

  beforeEach(() => {
    vi.useFakeTimers();
    vibrate = vi.fn();
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true, writable: true });
    // x > 200 → Pintura, 100..200 → Desarme, resto → fuera de cualquier destino
    document.elementFromPoint = vi.fn((x) => {
      if (x > 200) return screen.getByTestId('pintura');
      if (x > 100) return screen.getByTestId('desarme');
      return document.body;
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    delete document.elementFromPoint;
  });

  it('la pulsación larga (300 ms) inicia el arrastre y vibra', () => {
    render(<Demo esValido={() => true} onSoltar={vi.fn()} />);
    abajo(screen.getByText('Tarjeta'));
    act(() => vi.advanceTimersByTime(299));
    expect(estado()).toBe('reposo');
    act(() => vi.advanceTimersByTime(1));
    expect(estado()).toBe('ABC123|null|false');
    expect(vibrate).toHaveBeenCalled();
  });

  it('se cancela si el dedo se mueve antes del umbral (deja desplazar)', () => {
    const onSoltar = vi.fn();
    render(<Demo esValido={() => true} onSoltar={onSoltar} />);
    abajo(screen.getByText('Tarjeta'));
    act(() => vi.advanceTimersByTime(100));
    mover(40, 10);
    act(() => vi.advanceTimersByTime(400));
    expect(estado()).toBe('reposo');
    expect(vibrate).not.toHaveBeenCalled();
    soltar(250);
    expect(onSoltar).not.toHaveBeenCalled();
  });

  it('un movimiento menor al umbral no cancela la pulsación', () => {
    render(<Demo esValido={() => true} onSoltar={vi.fn()} />);
    abajo(screen.getByText('Tarjeta'));
    mover(14, 13);
    act(() => vi.advanceTimersByTime(300));
    expect(estado()).toBe('ABC123|null|false');
  });

  it('soltar en un destino válido llama a onSoltar(item, destino)', () => {
    const onSoltar = vi.fn();
    render(<Demo esValido={(d) => d === 'Pintura'} onSoltar={onSoltar} />);
    abajo(screen.getByText('Tarjeta'));
    act(() => vi.advanceTimersByTime(300));
    act(() => mover(250));
    expect(estado()).toBe('ABC123|Pintura|true');
    act(() => soltar(250));
    expect(onSoltar).toHaveBeenCalledWith('ABC123', 'Pintura');
    expect(estado()).toBe('reposo');
  });

  it('soltar en un destino bloqueado no llama a onSoltar', () => {
    const onSoltar = vi.fn();
    render(<Demo esValido={(d) => d === 'Pintura'} onSoltar={onSoltar} />);
    abajo(screen.getByText('Tarjeta'));
    act(() => vi.advanceTimersByTime(300));
    act(() => mover(150));
    expect(estado()).toBe('ABC123|Desarme|false');
    act(() => soltar(150));
    expect(onSoltar).not.toHaveBeenCalled();
    expect(estado()).toBe('reposo');
  });

  it('soltar fuera de cualquier destino no llama a onSoltar', () => {
    const onSoltar = vi.fn();
    render(<Demo esValido={() => true} onSoltar={onSoltar} />);
    abajo(screen.getByText('Tarjeta'));
    act(() => vi.advanceTimersByTime(300));
    act(() => soltar(20));
    expect(onSoltar).not.toHaveBeenCalled();
  });

  it('pointercancel aborta el arrastre', () => {
    const onSoltar = vi.fn();
    render(<Demo esValido={() => true} onSoltar={onSoltar} />);
    abajo(screen.getByText('Tarjeta'));
    act(() => vi.advanceTimersByTime(300));
    act(() => fireEvent.pointerCancel(window, { pointerId: 1 }));
    expect(estado()).toBe('reposo');
    soltar(250);
    expect(onSoltar).not.toHaveBeenCalled();
  });

  it('el toque corto deja pasar el click; tras un arrastre el click se suprime', () => {
    const onTap = vi.fn();
    render(<Demo esValido={() => true} onSoltar={vi.fn()} onTap={onTap} />);
    const tarjeta = screen.getByText('Tarjeta');

    abajo(tarjeta);
    soltar(10);
    fireEvent.click(tarjeta);
    expect(onTap).toHaveBeenCalledTimes(1);

    abajo(tarjeta);
    act(() => vi.advanceTimersByTime(300));
    act(() => soltar(10));
    fireEvent.click(tarjeta);
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('inactivo no arrastra', () => {
    render(<Demo activo={false} esValido={() => true} onSoltar={vi.fn()} />);
    abajo(screen.getByText('Tarjeta'));
    act(() => vi.advanceTimersByTime(500));
    expect(estado()).toBe('reposo');
  });

  it('ignora el botón secundario del ratón', () => {
    render(<Demo esValido={() => true} onSoltar={vi.fn()} />);
    fireEvent.pointerDown(screen.getByText('Tarjeta'), { clientX: 10, clientY: 10, pointerId: 1, button: 2 });
    act(() => vi.advanceTimersByTime(500));
    expect(estado()).toBe('reposo');
  });
});
