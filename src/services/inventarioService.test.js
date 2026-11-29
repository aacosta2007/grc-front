import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./httpClient', () => ({
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
  USE_MOCK: false,
}));

import http from './httpClient';
import * as inventarioService from './inventarioService';
import * as observacionService from './observacionService';

// InventarioResponseDto tal como lo describe el contrato 2.3
const actaDto = (extra = {}) => ({
  idInventario: 12,
  createAt: '2026-11-29T10:15:00',
  usuario: { idUsuario: 3, nombreCompleto: 'Ricardo Peña' },
  vehiculo: { idVehiculo: 4, placa: 'ABC123', marca: 'Renault', modelo: 'Duster', anio: 2020, color: 'Blanco', vin: null },
  cliente: { idPersona: 9, documento: '2020193133', nombreCompleto: 'Adrian', celular: '31034568790', correo: null },
  kilometraje: 40000,
  nivelCombustible: 'MEDIO',
  observaciones: null,
  nombreFirmaCliente: 'Diana Rojas',
  documentoFirmaCliente: '1032456789',
  detalles: [{ categoria: 'TESTIGO', items: [{ idItemInventario: 1, codigo: 'CHECK_ENGINE', nombre: 'Check Engine', marcado: true }] }],
  danos: [{ idItemInventario: 37, codigo: 'TECHO', nombre: 'Techo', tiposDano: ['GOLPE', 'RAYON'] }],
  piezasConDano: 1,
  imagenes: [{ id: 40, url: '/api/inventario/imagenes/40', nombre: 'a.jpg', fecha: '2026-11-29T10:15:00' }],
  ...extra,
});

afterEach(() => vi.resetAllMocks());

describe('getInventario', () => {
  it('usa /orden/{id}/inventario y adapta el acta', async () => {
    http.get.mockResolvedValue(actaDto());
    const acta = await inventarioService.getInventario(2481);
    expect(http.get).toHaveBeenCalledWith('/orden/2481/inventario');
    expect(acta).toMatchObject({
      idInventario: 12,
      fecha: '2026-11-29T10:15:00',
      usuario: { id: 3, nombre: 'Ricardo Peña' },
      vehiculo: { placa: 'ABC123', marca: 'Renault', modelo: 'Duster', anio: 2020, color: 'Blanco' },
      cliente: { nombre: 'Adrian', documento: '2020193133', celular: '31034568790' },
      observaciones: '',
      piezasConDano: 1,
      imagenes: [{ id: 40, nombre: 'a.jpg', fecha: '2026-11-29T10:15:00' }],
    });
    expect(acta.danos[0].tiposDano).toEqual(['GOLPE', 'RAYON']);
  });

  it('el 404 significa "sin acta" y devuelve null', async () => {
    http.get.mockRejectedValue(Object.assign(new Error('La orden no tiene inventario'), { status: 404 }));
    expect(await inventarioService.getInventario(2481)).toBeNull();
  });

  it('los demás errores se propagan', async () => {
    http.get.mockRejectedValue(Object.assign(new Error('Fallo'), { status: 500 }));
    await expect(inventarioService.getInventario(2481)).rejects.toThrow('Fallo');
  });
});

describe('crearInventario', () => {
  it('envía un solo multipart con datos, las dos firmas y las fotos', async () => {
    http.post.mockResolvedValue(actaDto());
    const datos = { kilometraje: 1, detalles: [], danos: [] };
    const firmaTaller = new Blob(['t'], { type: 'image/png' });
    const firmaCliente = new Blob(['c'], { type: 'image/png' });
    const foto = new File(['f'], 'f.jpg', { type: 'image/jpeg' });

    const acta = await inventarioService.crearInventario(2481, { datos, firmaTaller, firmaCliente, archivos: [foto] });

    const [url, form] = http.post.mock.calls[0];
    expect(url).toBe('/orden/2481/inventario');
    expect(JSON.parse(await form.get('datos').text())).toEqual(datos);
    expect(form.get('firmaTaller').name).toBe('firma-taller.png');
    expect(form.get('firmaCliente').name).toBe('firma-cliente.png');
    expect(form.getAll('archivos').map((f) => f.name)).toEqual(['f.jpg']);
    expect(acta.idInventario).toBe(12);
  });
});

describe('eliminarInventario y archivos', () => {
  it('DELETE con el motivo en el cuerpo', async () => {
    http.delete.mockResolvedValue('');
    await inventarioService.eliminarInventario(2481, 'Kilometraje mal escrito');
    expect(http.delete).toHaveBeenCalledWith('/orden/2481/inventario', { data: { motivo: 'Kilometraje mal escrito' } });
  });

  it('descarga fotos y firmas como blob', async () => {
    http.get.mockResolvedValue(new Blob());
    await inventarioService.getImagenBlob(40);
    await inventarioService.getFirmaBlob(12, 'cliente');
    expect(http.get).toHaveBeenCalledWith('/inventario/imagenes/40', { responseType: 'blob' });
    expect(http.get).toHaveBeenCalledWith('/inventario/12/firma/cliente', { responseType: 'blob' });
  });

  it('la galería descarga las fotos de tipo inventario de /inventario/imagenes', async () => {
    http.get.mockResolvedValue(new Blob());
    await observacionService.getFotoBlob('inventario', 40);
    expect(http.get).toHaveBeenCalledWith('/inventario/imagenes/40', { responseType: 'blob' });
  });
});
