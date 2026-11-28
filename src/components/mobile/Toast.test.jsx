import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { ToastProvider } from './Toast';
import useToast from './useToast';

function Disparador({ mensaje, opciones }) {
  const { mostrar, ocultar } = useToast();
  return (
    <>
      <button type="button" onClick={() => mostrar(mensaje, opciones)}>
        Mostrar
      </button>
      <button type="button" onClick={ocultar}>
        Ocultar
      </button>
    </>
  );
}

const montar = (mensaje, opciones) =>
  render(
    <ToastProvider>
      <Disparador mensaje={mensaje} opciones={opciones} />
    </ToastProvider>
  );

describe('Toast', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('muestra un éxito con role status y se oculta a los 3 s', () => {
    montar('ABC123 pasó a Pintura');
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar' }));
    const toast = screen.getByRole('status');
    expect(toast).toHaveTextContent('ABC123 pasó a Pintura');
    expect(toast).toHaveClass('grc-toast-exito');

    act(() => vi.advanceTimersByTime(2999));
    expect(screen.getByRole('status')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('un error usa role alert y respeta la duración', () => {
    montar('No se pudo cambiar la etapa', { tipo: 'error', duracion: 5000 });
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo cambiar la etapa');
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('un toast nuevo reemplaza al anterior y reinicia el temporizador', () => {
    montar('Guardado');
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar' }));
    act(() => vi.advanceTimersByTime(2000));
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar' }));
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getAllByRole('status')).toHaveLength(1);
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('ocultar() lo quita antes de tiempo', () => {
    montar('Info', { tipo: 'info' });
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar' }));
    expect(screen.getByRole('status')).toHaveClass('grc-toast-info');
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('fuera del provider useToast no rompe', () => {
    const { result } = renderHook(() => useToast());
    expect(() => result.current.mostrar('Hola')).not.toThrow();
  });
});
