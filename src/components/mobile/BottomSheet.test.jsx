import { describe, expect, it, vi } from 'vitest';
import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import BottomSheet from './BottomSheet';

function Demo({ onClose }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir
      </button>
      <BottomSheet
        open={open}
        onClose={() => {
          onClose?.();
          setOpen(false);
        }}
        title="Cambiar etapa"
        subtitle="ABC123 · N.º 2481"
        footer={<button type="button">Guardar</button>}
      >
        <input aria-label="Nota" />
      </BottomSheet>
    </>
  );
}

describe('BottomSheet', () => {
  it('no renderiza nada cerrada', () => {
    render(<BottomSheet open={false} title="X" />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('se renderiza en document.body como diálogo modal con título, cuerpo y pie', () => {
    const { container } = render(
      <BottomSheet open onClose={() => {}} title="Cambiar etapa" subtitle="Sub" footer={<button type="button">Guardar</button>}>
        <p>Contenido</p>
      </BottomSheet>
    );
    const dialogo = screen.getByRole('dialog', { name: 'Cambiar etapa' });
    expect(dialogo).toHaveAttribute('aria-modal', 'true');
    expect(container).not.toContainElement(dialogo);
    expect(screen.getByText('Sub')).toBeInTheDocument();
    expect(screen.getByText('Contenido')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar' }).closest('.grc-sheet-footer')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeInTheDocument();
  });

  it('usa labelledBy si se pasa', () => {
    render(<BottomSheet open title="Hoja" labelledBy="mi-titulo" />);
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-labelledby', 'mi-titulo');
    expect(document.getElementById('mi-titulo')).toHaveTextContent('Hoja');
  });

  it('Escape cierra, bloquea el scroll mientras está abierta y devuelve el foco', () => {
    const onClose = vi.fn();
    render(<Demo onClose={onClose} />);
    const abrir = screen.getByRole('button', { name: 'Abrir' });
    abrir.focus();
    fireEvent.click(abrir);

    const dialogo = screen.getByRole('dialog');
    expect(document.activeElement).toBe(dialogo);
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(abrir);
  });

  it('cierra con el botón Cerrar y con clic en el fondo, no con clic dentro', () => {
    const onClose = vi.fn();
    render(<BottomSheet open onClose={onClose} title="Hoja" />);
    fireEvent.mouseDown(screen.getByRole('dialog'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.mouseDown(document.querySelector('.grc-modal-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('Tab cicla el foco dentro de la hoja', () => {
    render(<Demo />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    const cerrar = screen.getByRole('button', { name: 'Cerrar' });
    const guardar = screen.getByRole('button', { name: 'Guardar' });
    guardar.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(cerrar);
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(guardar);
  });
});
