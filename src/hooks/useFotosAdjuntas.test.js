import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import useFotosAdjuntas, { validarFotos } from './useFotosAdjuntas';
import { comprimirImagen } from '../utils/comprimirImagen';

vi.mock('../utils/comprimirImagen', () => ({ comprimirImagen: vi.fn(async (f) => f) }));

const MB = 1024 * 1024;

// File con el tamaño indicado sin reservar la memoria
const archivo = (nombre, tipo, bytes) => {
  const f = new File(['x'], nombre, { type: tipo });
  Object.defineProperty(f, 'size', { value: bytes });
  return f;
};
const jpgs = (n, bytes = MB, prefijo = 'f') => Array.from({ length: n }, (_, i) => archivo(`${prefijo}${i}.jpg`, 'image/jpeg', bytes));

describe('validarFotos', () => {
  it('acepta JPEG y PNG de hasta 10 MB', () => {
    const r = validarFotos([archivo('a.jpg', 'image/jpeg', 10 * MB), archivo('b.png', 'image/png', MB)]);
    expect(r.aceptados.map((f) => f.name)).toEqual(['a.jpg', 'b.png']);
    expect(r.error).toBe('');
  });

  it('rechaza otros tipos y fotos de más de 10 MB', () => {
    const r = validarFotos([
      archivo('a.gif', 'image/gif', MB),
      archivo('b.jpg', 'image/jpeg', 10 * MB + 1),
      archivo('c.png', 'image/png', MB),
    ]);
    expect(r.aceptados.map((f) => f.name)).toEqual(['c.png']);
    expect(r.error).toMatch(/JPEG o PNG: a\.gif/);
    expect(r.error).toMatch(/10 MB: b\.jpg/);
  });

  it('sin tipo decide por la extensión', () => {
    const r = validarFotos([archivo('a.JPEG', '', MB), archivo('b.webp', '', MB)]);
    expect(r.aceptados.map((f) => f.name)).toEqual(['a.JPEG']);
  });

  it('no deja pasar de 200 MB por envío contando lo ya ocupado', () => {
    const r = validarFotos([archivo('a.jpg', 'image/jpeg', 8 * MB), archivo('b.jpg', 'image/jpeg', 5 * MB)], { bytes: 195 * MB });
    // 195 + 8 se pasa; 195 + 5 = 200 justo cabe
    expect(r.aceptados.map((f) => f.name)).toEqual(['b.jpg']);
    expect(r.error).toMatch(/200 MB por envío: a\.jpg\.$/);
  });

  it('no deja pasar de 150 fotos por envío', () => {
    const r = validarFotos(jpgs(5), { cantidad: 148 });
    expect(r.aceptados).toHaveLength(2);
    expect(r.error).toBe('Máximo 150 fotos por envío: se descartaron 3.');
    expect(validarFotos(jpgs(2), { cantidad: 149 }).error).toBe('Máximo 150 fotos por envío: se descartó 1.');
  });
});

describe('useFotosAdjuntas', () => {
  let n;
  beforeEach(() => {
    n = 0;
    URL.createObjectURL = vi.fn(() => `blob:${++n}`);
    URL.revokeObjectURL = vi.fn();
    comprimirImagen.mockImplementation(async (f) => f);
  });
  afterEach(() => vi.clearAllMocks());

  it('agrega, quita y limpia liberando los object URL', async () => {
    const { result, unmount } = renderHook(() => useFotosAdjuntas());

    await act(() => result.current.agregar([archivo('a.jpg', 'image/jpeg', MB), archivo('b.gif', 'image/gif', MB)]));
    expect(result.current.fotos.map((f) => f.nombre)).toEqual(['a.jpg']);
    expect(result.current.archivos.map((f) => f.name)).toEqual(['a.jpg']);
    expect(result.current.error).toMatch(/b\.gif/);

    await act(() => result.current.agregar([archivo('c.png', 'image/png', MB)]));
    act(() => result.current.quitar(result.current.fotos[0].key));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
    expect(result.current.fotos.map((f) => f.nombre)).toEqual(['c.png']);
    expect(result.current.error).toBe('');

    act(() => result.current.limpiar());
    expect(result.current.fotos).toEqual([]);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:2');

    await act(() => result.current.agregar([archivo('d.png', 'image/png', MB)]));
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:3');
  });

  it('comprime solo las fotos de tipo válido y guarda la versión comprimida', async () => {
    comprimirImagen.mockImplementation(async (f) => archivo(f.name.replace(/\.\w+$/, '.jpg'), 'image/jpeg', 400 * 1024));
    const { result } = renderHook(() => useFotosAdjuntas());
    await act(() => result.current.agregar([archivo('grande.png', 'image/png', 9 * MB), archivo('x.gif', 'image/gif', MB)]));
    expect(comprimirImagen).toHaveBeenCalledTimes(1);
    expect(result.current.archivos.map((f) => [f.name, f.size])).toEqual([['grande.jpg', 400 * 1024]]);
  });

  it('el tope de 10 MB se aplica a la foto ya comprimida', async () => {
    comprimirImagen.mockImplementation(async (f) => archivo(f.name, 'image/jpeg', MB));
    const { result } = renderHook(() => useFotosAdjuntas());
    await act(() => result.current.agregar([archivo('cruda.jpg', 'image/jpeg', 25 * MB)]));
    expect(result.current.fotos).toHaveLength(1);
    expect(result.current.error).toBe('');
  });

  it('marca "procesando" con el avance mientras comprime', async () => {
    let soltar;
    comprimirImagen.mockImplementationOnce((f) => new Promise((r) => (soltar = () => r(f))));
    const { result } = renderHook(() => useFotosAdjuntas());
    let tarea;
    act(() => {
      tarea = result.current.agregar([archivo('a.jpg', 'image/jpeg', MB), archivo('b.jpg', 'image/jpeg', MB)]);
    });
    await act(async () => {});
    expect(result.current.procesando).toBe(true);
    expect(result.current.progreso).toEqual({ hechas: 0, total: 2 });
    expect(result.current.archivos).toEqual([]);
    await act(async () => {
      soltar();
      await tarea;
    });
    expect(result.current.procesando).toBe(false);
    expect(result.current.progreso).toBeNull();
    expect(result.current.fotos).toHaveLength(2);
  });

  it('no comprime más allá del cupo de 150 y lo cuenta entre tandas', async () => {
    const { result } = renderHook(() => useFotosAdjuntas());
    await act(() => result.current.agregar(jpgs(100, MB, 'a')));
    await act(() => result.current.agregar(jpgs(60, MB, 'b')));
    expect(result.current.fotos).toHaveLength(150);
    expect(comprimirImagen).toHaveBeenCalledTimes(150);
    expect(result.current.error).toBe('Máximo 150 fotos por envío: se descartaron 10.');
    expect(result.current.max).toBe(150);
  });

  it('las tandas en cola respetan el cupo aunque se agreguen a la vez', async () => {
    const { result } = renderHook(() => useFotosAdjuntas());
    await act(() => Promise.all([result.current.agregar(jpgs(100, MB, 'a')), result.current.agregar(jpgs(100, MB, 'b'))]));
    expect(result.current.fotos).toHaveLength(150);
  });

  it('el tope de 200 MB cuenta las fotos adjuntas y los bytes reservados', async () => {
    const { result } = renderHook(() => useFotosAdjuntas({ bytesReservados: MB }));
    await act(() => result.current.agregar(jpgs(19, 10 * MB)));
    await act(() => result.current.agregar([archivo('nueve.jpg', 'image/jpeg', 9 * MB)]));
    expect(result.current.fotos).toHaveLength(20); // 190 + 9 + 1 reservado = 200
    await act(() => result.current.agregar([archivo('extra.jpg', 'image/jpeg', 1)]));
    expect(result.current.fotos).toHaveLength(20);
    expect(result.current.error).toMatch(/200 MB por envío: extra\.jpg/);
  });

  it('si se desmonta mientras comprime no crea object URL', async () => {
    let soltar;
    comprimirImagen.mockImplementationOnce((f) => new Promise((r) => (soltar = () => r(f))));
    const { result, unmount } = renderHook(() => useFotosAdjuntas());
    let tarea;
    act(() => {
      tarea = result.current.agregar([archivo('a.jpg', 'image/jpeg', MB)]);
    });
    await act(async () => {});
    unmount();
    soltar();
    await tarea;
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
});
