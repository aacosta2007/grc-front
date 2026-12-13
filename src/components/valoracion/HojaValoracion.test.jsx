import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('../../services/valoracionService', () => ({
  guardarValoracion: vi.fn(),
  getImagenBlob: vi.fn(),
}));

import * as valoracionService from '../../services/valoracionService';
import HojaValoracion from './HojaValoracion';
import { cantidadValida } from '../../utils/constants';

const orden = { id: 17, numero: 17, placa: 'XXX123', vehiculoTexto: 'Toyota Supra · 1986', cliente: { nombre: 'Adrian Acosta' } };

// Valoración ya guardada: una pieza con cantidad 3 y observación (sin campo en pantalla)
const valoracion = {
  id: 5,
  idOrden: 17,
  descripcion: 'Golpe lateral',
  detalles: [{ id: 1, pieza: 'Farola', accion: 'SUSTITUIR', gravedad: null, cantidad: 3, observacion: 'Izquierda' }],
  imagenes: [],
  cargadaCesvi: false,
};

const botonGuardar = () => screen.getByRole('button', { name: 'GUARDAR VALORACIÓN' });

afterEach(() => vi.resetAllMocks());

describe('cantidadValida', () => {
  it('acepta enteros de 1 a 999 y rechaza lo demás', () => {
    expect(cantidadValida('1')).toBe(1);
    expect(cantidadValida(999)).toBe(999);
    expect(cantidadValida('0')).toBeNull();
    expect(cantidadValida('1000')).toBeNull();
    expect(cantidadValida('2.5')).toBeNull();
    expect(cantidadValida('')).toBeNull();
  });
});

describe('HojaValoracion · cantidad de piezas', () => {
  it('carga la cantidad guardada, permite editarla y agregar piezas con cantidad', async () => {
    valoracionService.guardarValoracion.mockResolvedValue({ id: 5 });
    const onSaved = vi.fn();

    render(<HojaValoracion orden={orden} valoracion={valoracion} onSaved={onSaved} />);

    // La pieza existente muestra su cantidad
    const cantFarola = screen.getByLabelText('Cantidad de Farola');
    expect(cantFarola).toHaveValue(3);
    fireEvent.change(cantFarola, { target: { value: '4' } });

    // Pieza nueva con cantidad 2
    fireEvent.change(screen.getByLabelText('NOMBRE DE LA PIEZA'), { target: { value: 'Rin' } });
    fireEvent.change(screen.getByLabelText('CANTIDAD'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'SUSTITUIR' }));
    fireEvent.click(screen.getByRole('button', { name: 'AGREGAR A LA HOJA' }));
    expect(screen.getByLabelText('Cantidad de Rin')).toHaveValue(2);
    expect(screen.getByLabelText('CANTIDAD')).toHaveValue(1); // se reinicia para la siguiente pieza

    fireEvent.click(botonGuardar());

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ id: 5 }));
    const [idOrden, payload, esNueva, archivos, eliminadas] = valoracionService.guardarValoracion.mock.calls[0];
    expect(idOrden).toBe(17);
    expect(esNueva).toBe(false);
    expect(archivos).toEqual([]);
    expect(eliminadas).toEqual([]);
    expect(payload.detalles).toEqual([
      { pieza: 'Farola', accion: 'SUSTITUIR', gravedad: null, cantidad: 4, observacion: 'Izquierda' },
      { pieza: 'Rin', accion: 'SUSTITUIR', gravedad: null, cantidad: 2, observacion: null },
    ]);
  });

  it('no deja guardar ni agregar con una cantidad inválida', () => {
    render(<HojaValoracion orden={orden} valoracion={valoracion} onSaved={vi.fn()} />);

    fireEvent.change(screen.getByLabelText('Cantidad de Farola'), { target: { value: '0' } });
    expect(botonGuardar()).toBeDisabled();
    expect(screen.getByText(/Revisa las cantidades/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('NOMBRE DE LA PIEZA'), { target: { value: 'Rin' } });
    fireEvent.change(screen.getByLabelText('CANTIDAD'), { target: { value: '1000' } });
    expect(screen.getByRole('button', { name: 'AGREGAR A LA HOJA' })).toBeDisabled();
  });
});

describe('HojaValoracion · desmonte y monte (D/M)', () => {
  it('agrega una pieza D/M sin gravedad y la muestra en su propio bloque', async () => {
    valoracionService.guardarValoracion.mockResolvedValue({ id: 5 });
    const onSaved = vi.fn();
    render(<HojaValoracion orden={orden} valoracion={valoracion} onSaved={onSaved} />);

    fireEvent.change(screen.getByLabelText('NOMBRE DE LA PIEZA'), { target: { value: 'Paragolpes delantero' } });
    fireEvent.click(screen.getByRole('button', { name: 'D/M' }));
    expect(screen.getByRole('button', { name: 'D/M' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByLabelText('GRAVEDAD')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'AGREGAR A LA HOJA' }));

    expect(screen.getByText('DESMONTE Y MONTE')).toBeInTheDocument();
    fireEvent.click(botonGuardar());
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(valoracionService.guardarValoracion.mock.calls[0][1].detalles[1]).toEqual({
      pieza: 'Paragolpes delantero',
      accion: 'D/M',
      gravedad: null,
      cantidad: 1,
      observacion: null,
    });
  });
});

describe('HojaValoracion · autocompletar la pieza', () => {
  it('elige una sugerencia con las flechas y Enter, y con otro Enter la agrega', () => {
    render(<HojaValoracion orden={orden} valoracion={valoracion} onSaved={vi.fn()} />);
    const nombre = screen.getByRole('combobox', { name: 'NOMBRE DE LA PIEZA' });

    fireEvent.change(nombre, { target: { value: 'parag' } });
    expect(screen.getByRole('option', { name: 'Paragolpes delantero' })).toBeInTheDocument();
    fireEvent.keyDown(nombre, { key: 'ArrowDown' });
    fireEvent.keyDown(nombre, { key: 'Enter' });
    expect(nombre).toHaveValue('Paragolpes delantero');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    fireEvent.keyDown(nombre, { key: 'Enter' });
    // Reparar con "También pintar" (marcada por defecto): fila de Reparar y fila de Pintar
    expect(screen.getAllByLabelText('Cantidad de Paragolpes delantero')).toHaveLength(2);
    expect(nombre).toHaveValue('');
  });

  it('no sugiere piezas ya agregadas con la misma acción', () => {
    render(<HojaValoracion orden={orden} valoracion={{ ...valoracion, detalles: [{ id: 1, pieza: 'Farola izquierda', accion: 'REPARAR', gravedad: 'LEVE', cantidad: 1 }] }} onSaved={vi.fn()} />);
    const nombre = screen.getByRole('combobox', { name: 'NOMBRE DE LA PIEZA' });

    // Reparar (por defecto): la farola izquierda ya está
    fireEvent.change(nombre, { target: { value: 'farola' } });
    expect(screen.queryByRole('option', { name: 'Farola izquierda' })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Farola derecha' })).toBeInTheDocument();

    // Con otra acción sí se ofrece
    fireEvent.click(screen.getByRole('button', { name: 'SUSTITUIR' }));
    fireEvent.change(nombre, { target: { value: 'farola ' } });
    expect(screen.getByRole('option', { name: 'Farola izquierda' })).toBeInTheDocument();
  });
});

describe('HojaValoracion · guardado en una sola petición', () => {
  it('manda las fotos a quitar con la hoja', async () => {
    valoracionService.guardarValoracion.mockResolvedValue({ id: 5 });
    valoracionService.getImagenBlob.mockRejectedValue(new Error('sin foto'));
    const onSaved = vi.fn();
    render(<HojaValoracion orden={orden} valoracion={{ ...valoracion, imagenes: [{ id: 31, url: '/x', nombre: 'vieja.jpg' }] }} onSaved={onSaved} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Quitar foto vieja.jpg' }));
    fireEvent.click(botonGuardar());

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(valoracionService.guardarValoracion).toHaveBeenCalledTimes(1);
    const [, , , archivos, eliminadas] = valoracionService.guardarValoracion.mock.calls[0];
    expect(archivos).toEqual([]);
    expect(eliminadas).toEqual([31]);
  });

  it('si falla muestra el error y conserva piezas y fotos en el formulario', async () => {
    valoracionService.guardarValoracion.mockRejectedValue(new Error('No se pudo guardar la foto golpe.jpg'));
    const onSaved = vi.fn();
    render(<HojaValoracion orden={orden} valoracion={valoracion} onSaved={onSaved} />);

    fireEvent.change(screen.getByLabelText('NOMBRE DE LA PIEZA'), { target: { value: 'Capó' } });
    fireEvent.click(screen.getByRole('button', { name: 'AGREGAR A LA HOJA' }));
    fireEvent.click(botonGuardar());

    expect(await screen.findByText('No se pudo guardar la foto golpe.jpg')).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Cantidad de Farola')).toBeInTheDocument();
    expect(screen.getAllByLabelText('Cantidad de Capó')).toHaveLength(2); // Reparar + También pintar
    expect(botonGuardar()).toBeEnabled();
  });
});

// ───────── Móvil (≤900 px) ─────────
describe('HojaValoracion · móvil', () => {
  const matchMediaOriginal = window.matchMedia;
  const createOriginal = URL.createObjectURL;
  const revokeOriginal = URL.revokeObjectURL;

  beforeEach(() => {
    window.matchMedia = vi.fn((query) => ({ matches: true, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
    URL.createObjectURL = vi.fn(() => 'blob:foto');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => {
    window.matchMedia = matchMediaOriginal;
    URL.createObjectURL = createOriginal;
    URL.revokeObjectURL = revokeOriginal;
  });

  const grupoCantidad = (pieza) => screen.getByRole('group', { name: `Cantidad de ${pieza}` });

  it('no duplica el encabezado del AppBar y deja el guardado en la barra inferior', () => {
    render(<HojaValoracion orden={orden} valoracion={valoracion} onSaved={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /VOLVER ATRÁS/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/HOJA DE VALORACIÓN ·/)).not.toBeInTheDocument();
    const guardar = botonGuardar();
    expect(guardar.closest('.grc-action-bar')).toHaveClass('grc-action-bar-sin-nav');
    expect(screen.getByText('Al guardar se genera el PDF de la hoja y el ZIP de fotografías.')).toBeInTheDocument();
  });

  it('agrega piezas desde la hoja inferior y ajusta cantidades con el stepper', async () => {
    valoracionService.guardarValoracion.mockResolvedValue({ id: 5 });
    const onSaved = vi.fn();
    render(<HojaValoracion orden={orden} valoracion={valoracion} onSaved={onSaved} />);

    // Cantidad de la pieza existente: 3 → 4
    fireEvent.click(within(grupoCantidad('Farola')).getByRole('button', { name: 'Aumentar' }));
    expect(within(grupoCantidad('Farola')).getByText('4')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'AGREGAR PIEZA' }));
    const sheet = screen.getByRole('dialog', { name: 'Agregar pieza' });
    const agregar = within(sheet).getByRole('button', { name: 'AGREGAR A LA HOJA' });
    expect(agregar).toBeDisabled();

    fireEvent.change(within(sheet).getByLabelText('NOMBRE DE LA PIEZA'), { target: { value: 'Rin' } });
    // Reparar (por defecto) lleva gravedad; sustituir no
    expect(within(sheet).getByRole('radiogroup', { name: 'Gravedad' })).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('radio', { name: 'PINTAR' }));
    fireEvent.click(within(sheet).getByRole('radio', { name: 'GRAVE' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Aumentar' }));
    fireEvent.click(agregar);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(grupoCantidad('Rin')).getByText('2')).toBeInTheDocument();
    expect(screen.getByText('GRAVEDAD GRAVE')).toBeInTheDocument();

    fireEvent.click(botonGuardar());
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(valoracionService.guardarValoracion.mock.calls[0][1].detalles).toEqual([
      { pieza: 'Farola', accion: 'SUSTITUIR', gravedad: null, cantidad: 4, observacion: 'Izquierda' },
      { pieza: 'Rin', accion: 'PINTAR', gravedad: 'GRAVE', cantidad: 2, observacion: null },
    ]);
  });

  it('quita piezas con su botón de 44 px y bloquea el guardado sin piezas', () => {
    render(<HojaValoracion orden={orden} valoracion={valoracion} onSaved={vi.fn()} />);
    const quitar = screen.getByRole('button', { name: 'Quitar Farola' });
    expect(quitar).toHaveClass('hoja-movil-del');
    fireEvent.click(quitar);
    expect(screen.queryByText('Farola')).not.toBeInTheDocument();
    expect(botonGuardar()).toBeDisabled();
    expect(screen.getByText('Agrega al menos una pieza para poder guardar la hoja.')).toBeInTheDocument();
  });

  it('adjunta fotos con cámara o galería, valida el tipo y las manda con la hoja al guardar', async () => {
    let resolver;
    valoracionService.guardarValoracion.mockReturnValue(new Promise((r) => (resolver = r)));
    const onSaved = vi.fn();
    render(<HojaValoracion orden={orden} valoracion={valoracion} onSaved={onSaved} />);

    expect(screen.getByRole('button', { name: 'TOMAR FOTO' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'GALERÍA' })).toBeInTheDocument();
    const camara = screen.getByTestId('hoja-input-camara');
    expect(camara).toHaveAttribute('capture', 'environment');

    const foto = new File(['x'], 'golpe.jpg', { type: 'image/jpeg' });
    fireEvent.change(camara, { target: { files: [foto] } });
    expect(await screen.findByText(/^1 FOTO/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Quitar foto golpe.jpg' })).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('hoja-input-galeria'), { target: { files: [new File(['x'], 'nota.txt', { type: 'text/plain' })] } });
    expect(await screen.findByText(/Solo se admiten fotos JPEG o PNG: nota.txt/)).toBeInTheDocument();
    expect(await screen.findByText(/^1 FOTO/)).toBeInTheDocument();

    fireEvent.click(botonGuardar());
    expect(screen.getByRole('button', { name: 'GUARDANDO…' })).toBeDisabled();
    resolver({ id: 5 });
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    // Hoja y fotos en una sola llamada
    expect(valoracionService.guardarValoracion).toHaveBeenCalledTimes(1);
    expect(valoracionService.guardarValoracion).toHaveBeenCalledWith(17, expect.any(Object), false, [foto], []);
  });

  it('quita una foto nueva sin subirla', async () => {
    render(<HojaValoracion orden={orden} valoracion={valoracion} onSaved={vi.fn()} />);
    fireEvent.change(screen.getByTestId('hoja-input-galeria'), { target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] } });
    fireEvent.click(await screen.findByRole('button', { name: 'Quitar foto a.png' }));
    expect(screen.getByText('0 FOTOS')).toBeInTheDocument();
  });
});

// ───────── "También pintar": Reparar agrega además la fila de Pintura ─────────
describe('HojaValoracion · También pintar', () => {
  const agregar = (pieza, { cantidad, gravedad } = {}) => {
    fireEvent.change(screen.getByLabelText('NOMBRE DE LA PIEZA'), { target: { value: pieza } });
    if (cantidad) fireEvent.change(screen.getByLabelText('CANTIDAD'), { target: { value: String(cantidad) } });
    if (gravedad) fireEvent.change(screen.getByLabelText('GRAVEDAD'), { target: { value: gravedad } });
    fireEvent.click(screen.getByRole('button', { name: 'AGREGAR A LA HOJA' }));
  };
  const guardarYLeer = async () => {
    valoracionService.guardarValoracion.mockResolvedValue({ id: 5 });
    fireEvent.click(botonGuardar());
    await waitFor(() => expect(valoracionService.guardarValoracion).toHaveBeenCalled());
    return valoracionService.guardarValoracion.mock.calls[0][1].detalles;
  };

  it('con Reparar viene marcada y crea dos filas independientes con la misma cantidad y gravedad', async () => {
    render(<HojaValoracion orden={orden} valoracion={valoracion} onSaved={vi.fn()} />);
    const casilla = screen.getByRole('checkbox', { name: 'También pintar' });
    expect(casilla).toBeChecked();

    agregar('Capó', { cantidad: 2, gravedad: 'GRAVE' });
    const cantidades = screen.getAllByLabelText('Cantidad de Capó');
    expect(cantidades).toHaveLength(2);
    // Independientes: cambiar una no toca la otra
    fireEvent.change(cantidades[1], { target: { value: '5' } });
    expect(cantidades[0]).toHaveValue(2);

    const detalles = await guardarYLeer();
    expect(detalles.filter((d) => d.pieza === 'Capó')).toEqual([
      { pieza: 'Capó', accion: 'REPARAR', gravedad: 'GRAVE', cantidad: 2, observacion: null },
      { pieza: 'Capó', accion: 'PINTAR', gravedad: 'GRAVE', cantidad: 5, observacion: null },
    ]);
  });

  it('no duplica la pieza si ya está en Pintura (sin distinguir mayúsculas ni espacios)', async () => {
    const conPintura = { ...valoracion, detalles: [{ id: 1, pieza: 'Capó', accion: 'PINTAR', gravedad: 'LEVE', cantidad: 1 }] };
    render(<HojaValoracion orden={orden} valoracion={conPintura} onSaved={vi.fn()} />);
    agregar('  capó ');
    const detalles = await guardarYLeer();
    expect(detalles.map((d) => d.accion)).toEqual(['PINTAR', 'REPARAR']);
  });

  it('desmarcada agrega solo la fila de Reparar', async () => {
    render(<HojaValoracion orden={orden} valoracion={valoracion} onSaved={vi.fn()} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'También pintar' }));
    agregar('Capó');
    expect(screen.getAllByLabelText('Cantidad de Capó')).toHaveLength(1);
    // Para la siguiente pieza vuelve a quedar marcada
    expect(screen.getByRole('checkbox', { name: 'También pintar' })).toBeChecked();
    const detalles = await guardarYLeer();
    expect(detalles.filter((d) => d.pieza === 'Capó').map((d) => d.accion)).toEqual(['REPARAR']);
  });

  it('no aparece con Sustituir, Pintar ni D/M', () => {
    render(<HojaValoracion orden={orden} valoracion={valoracion} onSaved={vi.fn()} />);
    ['SUSTITUIR', 'PINTAR', 'D/M'].forEach((accion) => {
      fireEvent.click(screen.getByRole('button', { name: accion }));
      expect(screen.queryByRole('checkbox', { name: 'También pintar' })).not.toBeInTheDocument();
    });
    agregar('Rin');
    expect(screen.getAllByLabelText('Cantidad de Rin')).toHaveLength(1);
  });

  it('en el celular la casilla está en la hoja inferior de agregar pieza', () => {
    const matchMediaOriginal = window.matchMedia;
    window.matchMedia = vi.fn((query) => ({ matches: true, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
    try {
      render(<HojaValoracion orden={orden} valoracion={valoracion} onSaved={vi.fn()} />);
      fireEvent.click(screen.getByRole('button', { name: 'AGREGAR PIEZA' }));
      const sheet = screen.getByRole('dialog', { name: 'Agregar pieza' });
      expect(within(sheet).getByRole('checkbox', { name: 'También pintar' })).toBeChecked();
      fireEvent.change(within(sheet).getByLabelText('NOMBRE DE LA PIEZA'), { target: { value: 'Techo' } });
      fireEvent.click(within(sheet).getByRole('button', { name: 'AGREGAR A LA HOJA' }));
      expect(screen.getAllByRole('group', { name: 'Cantidad de Techo' })).toHaveLength(2);
    } finally {
      window.matchMedia = matchMediaOriginal;
    }
  });
});
