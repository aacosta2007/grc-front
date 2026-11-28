import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Switch from './Switch';

describe('Switch', () => {
  it('es un switch con nombre y descripción', () => {
    render(<Switch id="notif" checked={false} onChange={() => {}} label="Notificar al cliente" descripcion="Por WhatsApp" />);
    const sw = screen.getByRole('switch', { name: 'Notificar al cliente' });
    expect(sw).toHaveAttribute('aria-checked', 'false');
    expect(sw).toHaveAttribute('id', 'notif');
    expect(sw).toHaveAccessibleDescription('Por WhatsApp');
  });

  it('alterna el valor al tocar', () => {
    const onChange = vi.fn();
    const { rerender } = render(<Switch checked={false} onChange={onChange} label="Visto" />);
    fireEvent.click(screen.getByRole('switch'));
    expect(onChange).toHaveBeenLastCalledWith(true);

    rerender(<Switch checked onChange={onChange} label="Visto" />);
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('switch'));
    expect(onChange).toHaveBeenLastCalledWith(false);
  });

  it('deshabilitado no cambia', () => {
    const onChange = vi.fn();
    render(<Switch checked={false} onChange={onChange} label="Visto" disabled />);
    fireEvent.click(screen.getByRole('switch'));
    expect(onChange).not.toHaveBeenCalled();
  });
});
