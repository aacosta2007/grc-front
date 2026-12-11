import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./httpClient', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  USE_MOCK: false,
}));

import http from './httpClient';
import * as valoracionService from './valoracionService';

// ValoracionResponseDto tal como lo devuelve el backend
const valoracionDto = (detalles) => ({
  idValoracion: 5,
  idOrdenReparacion: 17,
  descripcionGeneral: 'Golpe lateral',
  detalles,
  imagenes: [],
  cargadaCesvi: false,
  cargadaCesviAt: null,
  autor: 'Adrian Acosta',
  createAt: '2026-11-01T10:00:00',
  updateAt: null,
});

afterEach(() => vi.resetAllMocks());

// La hoja viaja en la parte "datos" (JSON) del multipart
const leerDatos = async (form) => JSON.parse(await form.get('datos').text());

describe('guardarValoracion', () => {
  it('manda cantidad y observación de cada pieza (crear con POST multipart)', async () => {
    http.post.mockResolvedValue(valoracionDto([]));

    await valoracionService.guardarValoracion(
      17,
      {
        descripcion: 'Golpe lateral',
        detalles: [
          { pieza: 'Farola', accion: 'SUSTITUIR', gravedad: null, cantidad: 2, observacion: null },
          { pieza: 'Puerta', accion: 'REPARAR', gravedad: 'MEDIA', cantidad: 1, observacion: 'Abolladura' },
        ],
      },
      true
    );

    const [url, form] = http.post.mock.calls[0];
    expect(url).toBe('/orden/17/valoracion');
    expect(form).toBeInstanceOf(FormData);
    expect(form.get('datos').type).toBe('application/json');
    expect(await leerDatos(form)).toEqual({
      descripcionGeneral: 'Golpe lateral',
      detalles: [
        { pieza: 'Farola', accion: 'SUSTITUCION', gravedad: null, cantidad: 2, observacion: null },
        { pieza: 'Puerta', accion: 'REPARACION', gravedad: 'MEDIO', cantidad: 1, observacion: 'Abolladura' },
      ],
      imagenesEliminar: [],
    });
    expect(form.getAll('archivos')).toEqual([]);
  });

  it('al editar (PUT) conserva la cantidad; si una pieza no la trae manda 1', async () => {
    http.put.mockResolvedValue(valoracionDto([]));

    await valoracionService.guardarValoracion(
      17,
      { descripcion: '', detalles: [{ pieza: 'Capó', accion: 'PINTAR', gravedad: 'LEVE' }] },
      false
    );

    const [url, form] = http.put.mock.calls[0];
    expect(url).toBe('/orden/17/valoracion');
    expect(await leerDatos(form)).toEqual({
      descripcionGeneral: '',
      detalles: [{ pieza: 'Capó', accion: 'PINTAR', gravedad: 'LEVE', cantidad: 1, observacion: null }],
      imagenesEliminar: [],
    });
  });

  it('manda hoja, fotos nuevas y fotos a quitar en una sola petición', async () => {
    http.put.mockResolvedValue(valoracionDto([]));
    const a = new File(['a'], 'a.jpg', { type: 'image/jpeg' });
    const b = new File(['b'], 'b.png', { type: 'image/png' });

    await valoracionService.guardarValoracion(17, { descripcion: '', detalles: [{ pieza: 'Capó', accion: 'PINTAR', gravedad: 'LEVE' }] }, false, [a, b], [7, 9]);

    expect(http.put).toHaveBeenCalledTimes(1);
    expect(http.post).not.toHaveBeenCalled();
    const form = http.put.mock.calls[0][1];
    expect(form.getAll('archivos').map((f) => f.name)).toEqual(['a.jpg', 'b.png']);
    expect((await leerDatos(form)).imagenesEliminar).toEqual([7, 9]);
  });

  it('al crear no manda fotos a quitar aunque lleguen', async () => {
    http.post.mockResolvedValue(valoracionDto([]));
    await valoracionService.guardarValoracion(17, { descripcion: '', detalles: [] }, true, [], [3]);
    expect((await leerDatos(http.post.mock.calls[0][1])).imagenesEliminar).toEqual([]);
  });

  it('D/M viaja como DESMONTE_MONTE y sin gravedad', async () => {
    http.post.mockResolvedValue(valoracionDto([]));
    await valoracionService.guardarValoracion(17, { descripcion: '', detalles: [{ pieza: 'Paragolpes delantero', accion: 'D/M', gravedad: 'LEVE' }] }, true);
    expect((await leerDatos(http.post.mock.calls[0][1])).detalles).toEqual([
      { pieza: 'Paragolpes delantero', accion: 'DESMONTE_MONTE', gravedad: null, cantidad: 1, observacion: null },
    ]);
  });
});

describe('getValoracion', () => {
  it('trae la cantidad y la observación de cada pieza', async () => {
    http.get.mockResolvedValue(
      valoracionDto([
        { idValoracionDetalle: 1, pieza: 'Farola', accion: 'SUSTITUCION', gravedad: null, cantidad: 3, observacion: 'Izquierda' },
      ])
    );

    const v = await valoracionService.getValoracion(17);

    expect(v.detalles[0]).toEqual({
      id: 1,
      pieza: 'Farola',
      accion: 'SUSTITUIR',
      gravedad: null,
      cantidad: 3,
      observacion: 'Izquierda',
    });
  });

  it('lee DESMONTE_MONTE como D/M', async () => {
    http.get.mockResolvedValue(
      valoracionDto([{ idValoracionDetalle: 2, pieza: 'Capó', accion: 'DESMONTE_MONTE', gravedad: null, cantidad: 1, observacion: null }])
    );
    const v = await valoracionService.getValoracion(17);
    expect(v.detalles[0].accion).toBe('D/M');
    expect(v.detalles[0].gravedad).toBeNull();
  });
});
