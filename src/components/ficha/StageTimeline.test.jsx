import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import StageTimeline from './StageTimeline';

describe('StageTimeline', () => {
  it('pinta completada, actual y pendiente con sus textos y acciones', () => {
    const onObservar = vi.fn();
    const onMover = vi.fn();
    render(
      <StageTimeline
        etapas={[
          { id: 1, nombre: 'Desarme', estado: 'completada', detalle: 'Completada · 13 NOV · Andrés', onObservar },
          {
            id: 2,
            nombre: 'Latonería',
            estado: 'actual',
            tecnico: 'Mónica Salazar',
            diasTexto: '6 días',
            alerta: 'critico',
            detalle: '6 días en la etapa · desde 16 NOV',
          },
          { id: 3, nombre: 'Bancada', estado: 'pendiente', detalle: 'No requiere técnico', ctaLabel: 'MOVER AQUÍ', onMover },
          { id: 4, nombre: 'Pintura', estado: 'pendiente', detalle: 'Pintor' },
        ]}
      />
    );

    const items = within(screen.getByRole('list', { name: 'Proceso de reparación' })).getAllByRole('listitem');
    expect(items.map((li) => li.dataset.estado)).toEqual(['completada', 'actual', 'pendiente', 'pendiente']);

    // Completada: verde con check (svg en el punto) y lápiz de 44 px
    expect(items[0].querySelector('.ficha-tl-punto svg')).not.toBeNull();
    fireEvent.click(within(items[0]).getByRole('button', { name: 'Observación de Desarme' }));
    expect(onObservar).toHaveBeenCalledTimes(1);

    // Actual: EN CURSO · n días, aria-current y alerta con texto (no solo color)
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(within(items[1]).getByText('EN CURSO · 6 días')).toBeInTheDocument();
    expect(within(items[1]).getByText(/6 días en la etapa/)).toHaveClass('ficha-tl-alerta-critico');
    expect(within(items[1]).getByText(/CRÍTICA/)).toBeInTheDocument();

    // Pendiente con acción: fila-botón "Mover aquí ›"
    fireEvent.click(within(items[2]).getByRole('button', { name: 'MOVER AQUÍ: Bancada' }));
    expect(onMover).toHaveBeenCalledTimes(1);

    // Pendiente sin acción: no es interactiva
    expect(within(items[3]).queryByRole('button')).toBeNull();
  });
});
