import { describe, expect, it } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import ActionBar from './ActionBar';
import { Button } from '../ui';

describe('ActionBar', () => {
  it('pinta sus acciones y un espaciador oculto para lectores de pantalla', () => {
    const { container } = render(
      <ActionBar>
        <Button variant="outline">Observación</Button>
        <Button>Cambiar etapa</Button>
      </ActionBar>
    );
    const barra = container.querySelector('.grc-action-bar');
    expect(barra).toContainElement(screen.getByRole('button', { name: 'Cambiar etapa' }));
    expect(barra).not.toHaveClass('grc-action-bar-sin-nav');
    expect(container.querySelector('.grc-action-bar-espacio')).toHaveAttribute('aria-hidden', 'true');
  });

  it('sobreNav={false} la pega al borde inferior (pantallas sin barra de navegación)', () => {
    const { container } = render(
      <ActionBar sobreNav={false} className="extra">
        <Button>Crear orden</Button>
      </ActionBar>
    );
    expect(container.querySelector('.grc-action-bar')).toHaveClass('grc-action-bar-sin-nav', 'extra');
  });
});
