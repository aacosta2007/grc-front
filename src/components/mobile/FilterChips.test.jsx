import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import FilterChips from './FilterChips';

const opciones = [
  { id: 'lat', label: 'Latonería', conteo: 2 },
  { id: 'pin', label: 'Pintura', conteo: 1 },
  { id: 'todas', label: 'Todas' },
];

describe('FilterChips', () => {
  it('pinta un grupo con un botón por opción, conteo visible y aria-pressed', () => {
    render(<FilterChips opciones={opciones} valor="lat" onChange={() => {}} ariaLabel="Etapas" />);
    expect(screen.getByRole('group', { name: 'Etapas' })).toBeInTheDocument();
    const lat = screen.getByRole('button', { name: /Latonería/ });
    expect(lat).toHaveAttribute('aria-pressed', 'true');
    expect(lat).toHaveTextContent('2');
    expect(screen.getByRole('button', { name: /Pintura/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Todas' })).toBeInTheDocument();
  });

  it('avisa el id al tocar un chip', () => {
    const onChange = vi.fn();
    render(<FilterChips opciones={opciones} valor="lat" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /Pintura/ }));
    expect(onChange).toHaveBeenCalledWith('pin');
  });
});
