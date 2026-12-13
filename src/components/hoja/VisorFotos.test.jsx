import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import VisorFotos from './VisorFotos';

const fotos = [
  { id: 1, nombre: 'Frente' },
  { id: 2, nombre: 'Lateral' },
  { id: 3, nombre: 'Tablero' },
];

const createOriginal = URL.createObjectURL;
const revokeOriginal = URL.revokeObjectURL;
let n = 0;
beforeEach(() => {
  n = 0;
  URL.createObjectURL = vi.fn(() => `blob:foto-${++n}`);
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  URL.createObjectURL = createOriginal;
  URL.revokeObjectURL = revokeOriginal;
});

// Como en las pestañas: el visor solo se monta al pulsar VER FOTOS
function Pantalla({ cargarBlob }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)}>
        VER FOTOS (3)
      </button>
      {abierto && <VisorFotos titulo="FOTOS DEL INGRESO" etiqueta="N.º 18" fotos={fotos} cargarBlob={cargarBlob} onCerrar={() => setAbierto(false)} />}
    </>
  );
}

describe('VisorFotos', () => {
  it('no pide las fotos hasta abrirse; al abrir las pide todas', async () => {
    const cargarBlob = vi.fn(async () => new Blob(['x'], { type: 'image/jpeg' }));
    render(<Pantalla cargarBlob={cargarBlob} />);
    expect(cargarBlob).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'VER FOTOS (3)' }));
    expect(screen.getByRole('dialog', { name: 'FOTOS DEL INGRESO' })).toBeInTheDocument();
    await waitFor(() => expect(cargarBlob).toHaveBeenCalledTimes(3));
    expect(cargarBlob.mock.calls.map((c) => c[0].id)).toEqual([1, 2, 3]);
    expect(await screen.findByRole('img', { name: 'Frente' })).toHaveAttribute('src', 'blob:foto-1');
  });

  it('navega con anterior/siguiente, miniaturas y las flechas del teclado, con contador', async () => {
    render(<VisorFotos titulo="FOTOS" etiqueta="N.º 18" fotos={fotos} cargarBlob={async () => new Blob(['x'])} onCerrar={vi.fn()} />);
    expect(screen.getByText('N.º 18 · 1 DE 3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Foto siguiente' }));
    expect(screen.getByText('N.º 18 · 2 DE 3')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByText('N.º 18 · 3 DE 3')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowRight' }); // vuelve al inicio
    expect(screen.getByText('N.º 18 · 1 DE 3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Foto anterior' }));
    expect(screen.getByText('N.º 18 · 3 DE 3')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByText('N.º 18 · 2 DE 3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver foto 1' }));
    expect(screen.getByText('N.º 18 · 1 DE 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver foto 1' })).toHaveAttribute('aria-current', 'true');
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledTimes(3));
  });

  it('una foto que falla muestra el aviso sin romper el visor', async () => {
    const cargarBlob = vi.fn(async (f) => {
      if (f.id === 1) throw new Error('404');
      return new Blob(['x']);
    });
    render(<VisorFotos fotos={fotos} cargarBlob={cargarBlob} onCerrar={vi.fn()} />);
    expect(await screen.findByText('NO SE PUDO CARGAR LA FOTO')).toBeInTheDocument();
  });

  it('CERRAR y Escape cierran, y al cerrar libera los object URLs', async () => {
    const cargarBlob = vi.fn(async () => new Blob(['x']));
    render(<Pantalla cargarBlob={cargarBlob} />);
    fireEvent.click(screen.getByRole('button', { name: 'VER FOTOS (3)' }));
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledTimes(3));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(URL.revokeObjectURL.mock.calls.map((c) => c[0]).sort()).toEqual(['blob:foto-1', 'blob:foto-2', 'blob:foto-3']);

    fireEvent.click(screen.getByRole('button', { name: 'VER FOTOS (3)' }));
    fireEvent.click(screen.getByRole('button', { name: 'CERRAR' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
