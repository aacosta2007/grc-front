import { describe, expect, it } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import ProgressSteps from './ProgressSteps';

describe('ProgressSteps', () => {
  it('es un progressbar con el paso actual y el texto PASO n DE total', () => {
    const { container } = render(<ProgressSteps pasoActual={2} total={4} />);
    const barra = screen.getByRole('progressbar', { name: 'Progreso' });
    expect(barra).toHaveAttribute('aria-valuenow', '2');
    expect(barra).toHaveAttribute('aria-valuemin', '1');
    expect(barra).toHaveAttribute('aria-valuemax', '4');
    expect(barra).toHaveAttribute('aria-valuetext', 'Paso 2 de 4');
    expect(screen.getByText(/PASO 2 DE 4/)).toBeInTheDocument();
    expect(container.querySelectorAll('.grc-progress-seg')).toHaveLength(4);
    expect(container.querySelectorAll('.grc-progress-seg-hecho')).toHaveLength(2);
  });

  it('incluye la etiqueta del paso y limita el paso al rango', () => {
    render(<ProgressSteps pasoActual={9} total={3} etiquetas={['Placa', 'Documento', 'Cliente']} />);
    const barra = screen.getByRole('progressbar');
    expect(barra).toHaveAttribute('aria-valuenow', '3');
    expect(barra).toHaveAttribute('aria-valuetext', 'Paso 3 de 3: Cliente');
    expect(screen.getByText(/PASO 3 DE 3 · Cliente/)).toBeInTheDocument();
  });
});
