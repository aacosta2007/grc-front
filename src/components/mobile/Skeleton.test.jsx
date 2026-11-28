import { describe, expect, it } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { Skeleton, SkeletonCard } from './Skeleton';

describe('Skeleton', () => {
  it('pinta las líneas pedidas, oculto para lectores de pantalla', () => {
    const { container } = render(<Skeleton lineas={4} alto={12} ancho="50%" />);
    const lineas = container.querySelectorAll('.grc-skeleton-linea');
    expect(lineas).toHaveLength(4);
    expect(container.querySelector('.grc-skeleton')).toHaveAttribute('aria-hidden', 'true');
    expect(lineas[0]).toHaveStyle({ width: '50%', height: '12px' });
  });

  it('acepta listas de anchos', () => {
    const { container } = render(<Skeleton lineas={2} ancho={['30%', '80%']} />);
    const lineas = container.querySelectorAll('.grc-skeleton-linea');
    expect(lineas[1]).toHaveStyle({ width: '80%' });
  });
});

describe('SkeletonCard', () => {
  it('es una tarjeta con estado de carga anunciado', () => {
    const { container } = render(<SkeletonCard lineas={3} />);
    const estado = screen.getByRole('status');
    expect(estado).toHaveClass('grc-card');
    expect(estado).toHaveAttribute('aria-busy', 'true');
    expect(estado).toHaveTextContent('Cargando…');
    expect(container.querySelectorAll('.grc-skeleton-linea')).toHaveLength(3);
  });
});
