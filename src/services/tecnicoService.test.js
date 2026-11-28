import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// USE_MOCK se puede cambiar por test (es un getter sobre este estado)
const estado = vi.hoisted(() => ({ useMock: false }));

vi.mock('./httpClient', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  get USE_MOCK() {
    return estado.useMock;
  },
}));

vi.mock('./mock/mockApi', () => ({
  getTecnicos: vi.fn(),
  getTecnicosPorEspecialidad: vi.fn(),
  crearTecnico: vi.fn(),
  actualizarTecnico: vi.fn(),
  setTecnicoActivo: vi.fn(),
}));

import http from './httpClient';
import * as mock from './mock/mockApi';
import * as tecnicoService from './tecnicoService';

// Tecnico tal como lo devuelve el backend
const tecnicoDto = (extra = {}) => ({
  idPersona: 14,
  documento: '79452118',
  nombreCompleto: 'Pedro Pablo Arango',
  celular: '310 552 8841',
  correo: null,
  especialidad: 'LATONERO',
  activo: true,
  createAt: '2026-10-31T09:00:00',
  updateAt: '2026-10-31T09:00:00',
  enCurso: 2,
  ...extra,
});

// Forma que usa el front (y que devuelve la API simulada)
const PEDRO = {
  id: 14,
  nombre: 'Pedro Pablo Arango',
  documento: '79452118',
  celular: '310 552 8841',
  correo: null,
  especialidad: 'LATONERO',
  activo: true,
  enCurso: 2,
};

afterEach(() => {
  vi.resetAllMocks();
  estado.useMock = false;
});

describe('con la API simulada (USE_MOCK)', () => {
  beforeEach(() => {
    estado.useMock = true;
  });

  it('getTecnicosPorEspecialidad usa el mock y no llama al backend', async () => {
    mock.getTecnicosPorEspecialidad.mockResolvedValue([PEDRO]);

    const lista = await tecnicoService.getTecnicosPorEspecialidad('LATONERO');

    expect(mock.getTecnicosPorEspecialidad).toHaveBeenCalledWith('LATONERO');
    expect(lista).toEqual([PEDRO]);
    expect(http.get).not.toHaveBeenCalled();
  });

  it('getTecnicos pasa incluirInactivos al mock', async () => {
    mock.getTecnicos.mockResolvedValue([PEDRO]);

    expect(await tecnicoService.getTecnicos({ incluirInactivos: true })).toEqual([PEDRO]);
    expect(mock.getTecnicos).toHaveBeenCalledWith({ incluirInactivos: true });

    await tecnicoService.getTecnicos();
    expect(mock.getTecnicos).toHaveBeenLastCalledWith({ incluirInactivos: false });
    expect(http.get).not.toHaveBeenCalled();
  });

  it('crear y actualizar van al mock', async () => {
    const data = { nombre: 'Pedro Pablo Arango', documento: '79452118', celular: '310 552 8841', especialidad: 'LATONERO' };
    mock.crearTecnico.mockResolvedValue(PEDRO);
    mock.actualizarTecnico.mockResolvedValue(PEDRO);

    expect(await tecnicoService.crearTecnico(data)).toEqual(PEDRO);
    expect(mock.crearTecnico).toHaveBeenCalledWith(data);

    expect(await tecnicoService.actualizarTecnico(14, data)).toEqual(PEDRO);
    expect(mock.actualizarTecnico).toHaveBeenCalledWith(14, data);

    expect(http.post).not.toHaveBeenCalled();
    expect(http.get).not.toHaveBeenCalled();
    expect(http.put).not.toHaveBeenCalled();
  });

  it('desactivar y reactivar cambian el estado activo en el mock', async () => {
    await tecnicoService.desactivarTecnico(14);
    await tecnicoService.reactivarTecnico(14);

    expect(mock.setTecnicoActivo).toHaveBeenNthCalledWith(1, 14, false);
    expect(mock.setTecnicoActivo).toHaveBeenNthCalledWith(2, 14, true);
    expect(http.delete).not.toHaveBeenCalled();
    expect(http.patch).not.toHaveBeenCalled();
  });
});

describe('con el backend real', () => {
  it('getTecnicosPorEspecialidad usa /tecnico/especialidad/{esp} y adapta la forma', async () => {
    http.get.mockResolvedValue([tecnicoDto()]);

    const lista = await tecnicoService.getTecnicosPorEspecialidad('LATONERO');

    expect(http.get).toHaveBeenCalledWith('/tecnico/especialidad/LATONERO');
    expect(lista).toEqual([PEDRO]);
    expect(mock.getTecnicosPorEspecialidad).not.toHaveBeenCalled();
  });

  it('getTecnicos con inactivos junta /tecnico y /tecnico/desactivados', async () => {
    http.get.mockImplementation((url) =>
      Promise.resolve(url === '/tecnico' ? [tecnicoDto()] : [tecnicoDto({ idPersona: 15, activo: false, enCurso: undefined })])
    );

    const lista = await tecnicoService.getTecnicos({ incluirInactivos: true });

    expect(http.get.mock.calls.map(([url]) => url)).toEqual(['/tecnico', '/tecnico/desactivados']);
    expect(lista.map((t) => [t.id, t.activo, t.enCurso])).toEqual([
      [14, true, 2],
      [15, false, 0],
    ]);
  });

  it('desactivarTecnico usa DELETE y reactivarTecnico PATCH /reactivar', async () => {
    http.patch.mockResolvedValue(tecnicoDto());

    await tecnicoService.desactivarTecnico(14);
    expect(await tecnicoService.reactivarTecnico(14)).toEqual(PEDRO);

    expect(http.delete).toHaveBeenCalledWith('/tecnico/14');
    expect(http.patch).toHaveBeenCalledWith('/tecnico/14/reactivar');
    expect(mock.setTecnicoActivo).not.toHaveBeenCalled();
  });
});
