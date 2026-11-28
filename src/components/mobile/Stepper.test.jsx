import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Stepper from './Stepper';

describe('Stepper', () => {
  it('muestra el valor dentro de un grupo rotulado', () => {
    render(<Stepper id="cant" valor={2} onChange={() => {}} label="Cantidad" />);
    const grupo = screen.getByRole('group', { name: 'Cantidad' });
    expect(grupo).toHaveAttribute('id', 'cant');
    expect(grupo).toHaveTextContent('2');
  });

  it('suma y resta', () => {
    const onChange = vi.fn();
    render(<Stepper valor={2} onChange={onChange} min={1} max={5} label="Cantidad" />);
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar' }));
    expect(onChange).toHaveBeenLastCalledWith(3);
    fireEvent.click(screen.getByRole('button', { name: 'Disminuir' }));
    expect(onChange).toHaveBeenLastCalledWith(1);
  });

  it('respeta min y max deshabilitando el botón', () => {
    const onChange = vi.fn();
    const { rerender } = render(<Stepper valor={1} onChange={onChange} min={1} max={3} />);
    expect(screen.getByRole('button', { name: 'Disminuir' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Disminuir' }));
    expect(onChange).not.toHaveBeenCalled();

    rerender(<Stepper valor={3} onChange={onChange} min={1} max={3} />);
    expect(screen.getByRole('button', { name: 'Aumentar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Disminuir' })).toBeEnabled();
  });
});
