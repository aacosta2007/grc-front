import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Segmented from './Segmented';

const opciones = [
  { id: 'REPARAR', label: 'Reparar' },
  { id: 'SUSTITUIR', label: 'Sustituir' },
  { id: 'PINTAR', label: 'Pintar' },
];

describe('Segmented', () => {
  it('es un radiogroup con la opción activa marcada y solo ella en el orden de Tab', () => {
    render(<Segmented opciones={opciones} valor="SUSTITUIR" onChange={() => {}} ariaLabel="Acción sobre la pieza" />);
    expect(screen.getByRole('radiogroup', { name: 'Acción sobre la pieza' })).toBeInTheDocument();
    const sust = screen.getByRole('radio', { name: 'Sustituir' });
    expect(sust).toHaveAttribute('aria-checked', 'true');
    expect(sust).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('radio', { name: 'Reparar' })).toHaveAttribute('tabindex', '-1');
  });

  it('sin valor deja la primera opción en el orden de Tab', () => {
    render(<Segmented opciones={opciones} onChange={() => {}} ariaLabel="Acción" />);
    expect(screen.getByRole('radio', { name: 'Reparar' })).toHaveAttribute('tabindex', '0');
  });

  it('cambia con clic y con las flechas', () => {
    const onChange = vi.fn();
    render(<Segmented opciones={opciones} valor="REPARAR" onChange={onChange} ariaLabel="Acción" />);
    fireEvent.click(screen.getByRole('radio', { name: 'Pintar' }));
    expect(onChange).toHaveBeenLastCalledWith('PINTAR');

    const reparar = screen.getByRole('radio', { name: 'Reparar' });
    fireEvent.keyDown(reparar, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('SUSTITUIR');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Sustituir' }));
    fireEvent.keyDown(reparar, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith('PINTAR');
  });
});
