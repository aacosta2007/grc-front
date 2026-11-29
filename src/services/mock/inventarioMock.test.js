import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./db', async (importOriginal) => ({ ...(await importOriginal()), delay: () => Promise.resolve() }));

import { db, resetMockDb } from './db';
import * as mock from './inventarioMock';
import { getFotosOrden } from './mockApi';
import { armarDatosInventario, estadoInicial, itemsDe } from '../../utils/inventario';
import { ESTADO_ORDEN } from '../../utils/constants';

const ADMIN = { id: 1, rol: 'ADMIN' };
const ASESOR = { id: 2, rol: 'ASESOR' };
const png = () => new Blob(['firma'], { type: 'image/png' });

// Orden activa con ingreso al taller (2481 en la semilla)
const ID = 2481;

const datosCompletos = (catalogo) => {
  const estado = estadoInicial({ cliente: { nombre: 'Diana', documento: '1032456789' } });
  estado.kilometraje = '40000';
  estado.nivelCombustible = 'MEDIO';
  itemsDe(catalogo, 'VIDRIO').forEach((i) => (estado.vidrios[i.idItemInventario] = false));
  itemsDe(catalogo, 'ACCESORIO').forEach((i) => (estado.accesorios[i.idItemInventario] = true));
  const techo = itemsDe(catalogo, 'CARROCERIA').find((i) => i.codigo === 'TECHO');
  estado.danos[techo.idItemInventario] = ['RAYON', 'GOLPE'];
  return armarDatosInventario(catalogo, estado);
};

const crear = async (catalogo, extra = {}) =>
  mock.crearInventario(ID, { datos: datosCompletos(catalogo), firmaTaller: png(), firmaCliente: png(), archivos: [], ...extra }, ADMIN);

describe('inventario simulado', () => {
  let catalogo;
  beforeEach(async () => {
    resetMockDb();
    catalogo = await mock.getCatalogoInventario();
  });

  it('el catálogo tiene 53 ítems: 9 testigos, 6 vidrios, 19 accesorios y 19 piezas', () => {
    expect(catalogo.map((g) => [g.categoria, g.items.length])).toEqual([
      ['TESTIGO', 9],
      ['VIDRIO', 6],
      ['ACCESORIO', 19],
      ['CARROCERIA', 19],
    ]);
  });

  it('sin acta responde 404', async () => {
    await expect(mock.getInventario(ID)).rejects.toMatchObject({ status: 404 });
  });

  it('crea el acta y la devuelve con la forma del GET', async () => {
    const foto = new File(['x'], 'foto.jpg', { type: 'image/jpeg' });
    const acta = await crear(catalogo, { archivos: [foto] });
    expect(acta.kilometraje).toBe(40000);
    expect(acta.piezasConDano).toBe(1);
    expect(acta.danos[0]).toMatchObject({ codigo: 'TECHO', tiposDano: ['RAYON', 'GOLPE'] });
    expect(acta.detalles.map((g) => g.categoria)).toEqual(['TESTIGO', 'VIDRIO', 'ACCESORIO']);
    expect(acta.imagenes).toHaveLength(1);
    expect((await mock.getInventario(ID)).idInventario).toBe(acta.idInventario);
    const blob = await mock.getFirmaInventarioBlob(acta.idInventario, 'taller');
    expect(blob.type).toBe('image/png');
    const fotos = await getFotosOrden(ID);
    expect(fotos.filter((f) => f.origen === 'Inventario')).toHaveLength(1);
  });

  it('409: una sola acta, hoja incompleta, daño repetido y orden sin ingreso', async () => {
    const incompleta = datosCompletos(catalogo);
    incompleta.detalles.pop();
    await expect(
      mock.crearInventario(ID, { datos: incompleta, firmaTaller: png(), firmaCliente: png() }, ADMIN)
    ).rejects.toMatchObject({ status: 409 });

    const repetido = datosCompletos(catalogo);
    repetido.danos.push({ ...repetido.danos[0] });
    await expect(
      mock.crearInventario(ID, { datos: repetido, firmaTaller: png(), firmaCliente: png() }, ADMIN)
    ).rejects.toMatchObject({ status: 409 });

    await crear(catalogo);
    await expect(crear(catalogo)).rejects.toMatchObject({ status: 409, message: 'La orden ya tiene inventario' });

    const sinIngreso = db.ordenes.find((o) => o.estado === ESTADO_ORDEN.ACTIVA && !o.fechaIngresoReparacion);
    await expect(
      mock.crearInventario(sinIngreso.id, { datos: datosCompletos(catalogo), firmaTaller: png(), firmaCliente: png() }, ADMIN)
    ).rejects.toMatchObject({ status: 409 });
  });

  it('400: falta una firma o el kilometraje se sale del rango', async () => {
    await expect(crear(catalogo, { firmaCliente: null })).rejects.toMatchObject({ status: 400 });
    const datos = datosCompletos(catalogo);
    datos.kilometraje = 10000000;
    await expect(
      mock.crearInventario(ID, { datos, firmaTaller: png(), firmaCliente: png() }, ADMIN)
    ).rejects.toMatchObject({ status: 400, campos: { kilometraje: expect.any(String) } });
  });

  it('eliminar: 403 al asesor, 400 sin motivo y luego borra el acta y deja observación', async () => {
    const acta = await crear(catalogo, { archivos: [new File(['x'], 'f.jpg', { type: 'image/jpeg' })] });
    await expect(mock.eliminarInventario(ID, 'x', ASESOR)).rejects.toMatchObject({ status: 403 });
    await expect(mock.eliminarInventario(ID, '   ', ADMIN)).rejects.toMatchObject({ status: 400 });
    const obsAntes = db.observaciones.length;
    await mock.eliminarInventario(ID, 'Kilometraje mal', ADMIN);
    await expect(mock.getInventario(ID)).rejects.toMatchObject({ status: 404 });
    expect(db.observaciones).toHaveLength(obsAntes + 1);
    expect(db.observaciones.at(-1).texto).toMatch(/^Inventario de ingreso eliminado \(registrado el \d{2}\/\d{2}\/\d{4} \d{2}:\d{2} por .+\)\. Motivo: Kilometraje mal$/);
    await expect(mock.getImagenInventarioBlob(acta.imagenes[0].id)).rejects.toMatchObject({ status: 404 });
    expect((await getFotosOrden(ID)).some((f) => f.origen === 'Inventario')).toBe(false);
    await expect(mock.eliminarInventario(ID, 'otra vez', ADMIN)).rejects.toMatchObject({ status: 404 });
  });
});
