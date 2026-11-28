import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import DestinationList from './DestinationList';

const ORDEN = { id: 2481, placa: 'ABC123', columna: 'Latonería', etapasVisitadas: [1, 2] };

describe('DestinationList', () => {
  it('marca completadas, en curso y pendientes, con la especialidad requerida', () => {
    render(<DestinationList orden={ORDEN} onElegir={vi.fn()} />);
    const desarme = screen.getByRole('button', { name: /Desarme/ });
    expect(desarme).toHaveAttribute('aria-disabled', 'true');
    expect(desarme).toHaveTextContent('COMPLETADA · YA VISITADA · BLOQUEADA');
    expect(screen.getByRole('button', { name: /Latonería/ })).toHaveTextContent('EN CURSO · ETAPA ACTUAL');
    expect(screen.getByRole('button', { name: /Pintura/ })).toHaveTextContent('PENDIENTE · TÉCNICO PINTOR');
    expect(screen.getByRole('button', { name: /Bancada/ })).toHaveTextContent('NO PIDE TÉCNICO');
    expect(screen.getByRole('button', { name: /Entregado/ })).toHaveTextContent('SALE DEL TALLER');
    expect(screen.queryByRole('button', { name: /Asignado/ })).not.toBeInTheDocument();
  });

  it('solo elige destinos no bloqueados', () => {
    const onElegir = vi.fn();
    render(<DestinationList orden={ORDEN} onElegir={onElegir} />);
    fireEvent.click(screen.getByRole('button', { name: /Desarme/ }));
    expect(onElegir).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Pintura/ }));
    expect(onElegir).toHaveBeenCalledWith(6);
  });
});
