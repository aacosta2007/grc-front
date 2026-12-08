import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { EmptyState } from './ui';

describe('EmptyState', () => {
  it('muestra título, texto, nota y las dos acciones', () => {
    const crear = vi.fn();
    const ir = vi.fn();
    render(
      <EmptyState
        icon="hoja"
        titulo="Sin hoja de valoración"
        texto="Esta orden todavía no tiene piezas valoradas."
        accion={{ label: '+ CREAR HOJA', onClick: crear }}
        secundaria={{ label: 'IR A REPARACIÓN', onClick: ir }}
        nota="Piezas · fotos"
      />
    );
    expect(screen.getByRole('heading', { name: 'Sin hoja de valoración' })).toBeInTheDocument();
    expect(screen.getByText('Esta orden todavía no tiene piezas valoradas.')).toBeInTheDocument();
    expect(screen.getByText('Piezas · fotos')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+ CREAR HOJA' }));
    fireEvent.click(screen.getByRole('button', { name: 'IR A REPARACIÓN' }));
    expect(crear).toHaveBeenCalledTimes(1);
    expect(ir).toHaveBeenCalledTimes(1);
  });

  it('sin acciones no pinta botones', () => {
    render(<EmptyState icon="inventario" titulo="Sin inventario" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('compacto: sin ícono ni botón principal, con enlace a otro filtro', () => {
    const ir = vi.fn();
    const { container } = render(
      <EmptyState
        compacto
        icon="hoja"
        titulo="No hay órdenes sin cargar a CESVI"
        accion={{ label: 'NO SE MUESTRA', onClick: vi.fn() }}
        secundaria={{ label: 'Ver Sin valorar (1) →', onClick: ir }}
      />
    );
    expect(container.querySelector('svg')).toBeNull();
    expect(screen.queryByRole('button', { name: 'NO SE MUESTRA' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver Sin valorar (1) →' }));
    expect(ir).toHaveBeenCalledTimes(1);
  });
});
