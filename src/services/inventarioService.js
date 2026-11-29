import http, { USE_MOCK } from './httpClient';
import * as mock from './mock/mockApi';
import { getSessionUser } from './session';
import { aFormData } from './multipart';

// ─────────────────────────────────────────────────────────────────────────
// Inventario de ingreso (acta al ingresar a reparación). Contrato: brief-front-inventario.md §2.
//   GET    /inventario/items                       → catálogo agrupado (TESTIGO, VIDRIO, ACCESORIO, CARROCERIA)
//   POST   /orden/{id}/inventario                  → multipart: datos + firmaTaller + firmaCliente + archivos (201)
//   GET    /orden/{id}/inventario                  → el acta (404 = la orden no tiene acta)
//   DELETE /orden/{id}/inventario  { motivo }      → 204 (solo ADMIN/GERENTE)
//   GET    /inventario/imagenes/{idImagen}         → foto (blob, con token)
//   GET    /inventario/{idInventario}/firma/{taller|cliente} → PNG (blob, con token)
// El mock (mock/inventarioMock.js) responde con la misma forma que el backend, así que la
// normalización de abajo es la misma en los dos modos.
// ─────────────────────────────────────────────────────────────────────────

// Acta del backend → forma del front
export const actaDesdeBackend = (a) => {
  const v = a.vehiculo || {};
  const c = a.cliente || {};
  const u = a.usuario || {};
  const danos = (a.danos || []).map((d) => ({
    idItemInventario: d.idItemInventario,
    codigo: d.codigo,
    nombre: d.nombre,
    tiposDano: d.tiposDano || [],
  }));
  return {
    idInventario: a.idInventario,
    fecha: a.createAt,
    usuario: { id: u.idUsuario, nombre: u.nombreCompleto || '' },
    vehiculo: { placa: v.placa, marca: v.marca, modelo: v.modelo, anio: v.anio, color: v.color },
    cliente: { nombre: c.nombreCompleto, documento: c.documento, celular: c.celular },
    kilometraje: a.kilometraje,
    nivelCombustible: a.nivelCombustible,
    observaciones: a.observaciones || '',
    nombreFirmaCliente: a.nombreFirmaCliente || '',
    documentoFirmaCliente: a.documentoFirmaCliente || '',
    detalles: (a.detalles || []).map((g) => ({
      categoria: g.categoria,
      items: (g.items || []).map((i) => ({ idItemInventario: i.idItemInventario, codigo: i.codigo, nombre: i.nombre, marcado: !!i.marcado })),
    })),
    danos,
    piezasConDano: a.piezasConDano ?? danos.length,
    // Se descargan por id (GET /inventario/imagenes/{id}); `url` se ignora, como en observaciones
    imagenes: (a.imagenes || []).map((i) => ({ id: i.id, nombre: i.nombre || '', fecha: i.fecha })),
  };
};

// [{ categoria, items: [{ idItemInventario, codigo, nombre, orden }] }] en el orden del acta
export const getCatalogo = () => (USE_MOCK ? mock.getCatalogoInventario() : http.get('/inventario/items'));

// El acta de la orden, o null si todavía no tiene (el 404 no es un error para la pestaña)
export async function getInventario(idOrden) {
  try {
    const acta = USE_MOCK ? await mock.getInventario(idOrden) : await http.get(`/orden/${idOrden}/inventario`);
    return actaDesdeBackend(acta);
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}

// datos: la parte JSON del contrato 2.2 (utils/inventario.armarDatosInventario)
// firmaTaller / firmaCliente: Blob PNG · archivos: [File] (ya comprimidas por useFotosAdjuntas)
// Una sola petición, todo o nada. Devuelve el acta creada (201) en la forma del front.
export async function crearInventario(idOrden, { datos, firmaTaller, firmaCliente, archivos = [] }) {
  const acta = USE_MOCK
    ? await mock.crearInventario(idOrden, { datos, firmaTaller, firmaCliente, archivos }, getSessionUser())
    : await http.post(
        `/orden/${idOrden}/inventario`,
        aFormData(datos, archivos, {
          firmaTaller: { blob: firmaTaller, nombre: 'firma-taller.png' },
          firmaCliente: { blob: firmaCliente, nombre: 'firma-cliente.png' },
        })
      );
  return actaDesdeBackend(acta);
}

// Elimina el acta con su motivo (el backend deja una observación y borra fotos y firmas). 204.
export const eliminarInventario = (idOrden, motivo) =>
  USE_MOCK
    ? mock.eliminarInventario(idOrden, motivo, getSessionUser())
    : http.delete(`/orden/${idOrden}/inventario`, { data: { motivo } });

// Archivos con token: se piden como blob y se muestran con un object URL
export const getImagenBlob = (idImagen) =>
  USE_MOCK ? mock.getImagenInventarioBlob(idImagen) : http.get(`/inventario/imagenes/${idImagen}`, { responseType: 'blob' });

// quien: 'taller' | 'cliente'
export const getFirmaBlob = (idInventario, quien) =>
  USE_MOCK
    ? mock.getFirmaInventarioBlob(idInventario, quien)
    : http.get(`/inventario/${idInventario}/firma/${quien}`, { responseType: 'blob' });
