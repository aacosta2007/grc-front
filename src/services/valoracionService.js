import http, { USE_MOCK } from './httpClient';
import * as mock from './mock/mockApi';
import { getSessionUser } from './session';
import { aFormData } from './multipart';
import { ordenDesdeBackend } from './ordenService';
import { ACCION_PIEZA, FILTROS_VALORACION, accionLlevaGravedad } from '../utils/constants';

const ACCION_A_BACK = {
  [ACCION_PIEZA.REPARAR]: 'REPARACION',
  [ACCION_PIEZA.SUSTITUIR]: 'SUSTITUCION',
  [ACCION_PIEZA.PINTAR]: 'PINTAR',
  [ACCION_PIEZA.DESMONTE_MONTE]: 'DESMONTE_MONTE',
};
const ACCION_DESDE_BACK = {
  REPARACION: ACCION_PIEZA.REPARAR,
  SUSTITUCION: ACCION_PIEZA.SUSTITUIR,
  PINTAR: ACCION_PIEZA.PINTAR,
  DESMONTE_MONTE: ACCION_PIEZA.DESMONTE_MONTE,
};

const GRAVEDAD_A_BACK = { LEVE: 'LEVE', MEDIA: 'MEDIO', GRAVE: 'FUERTE' };
const GRAVEDAD_DESDE_BACK = { LEVE: 'LEVE', MEDIO: 'MEDIA', FUERTE: 'GRAVE' };

const FILTRO_A_BACK = {
  [FILTROS_VALORACION.SIN_VALORAR]: 'SIN_VALORAR',
  [FILTROS_VALORACION.SIN_CARGAR]: 'SIN_CARGAR',
  [FILTROS_VALORACION.CARGADAS]: 'CARGADAS',
};

const desdeBackend = (v) => ({
  id: v.idValoracion,
  idOrden: v.idOrdenReparacion,
  descripcion: v.descripcionGeneral || '',
  detalles: (v.detalles || []).map((d) => ({
    id: d.idValoracionDetalle,
    pieza: d.pieza,
    accion: ACCION_DESDE_BACK[d.accion],
    gravedad: d.gravedad ? GRAVEDAD_DESDE_BACK[d.gravedad] : null,
    cantidad: d.cantidad,
    observacion: d.observacion,
  })),
  imagenes: (v.imagenes || []).map((i) => ({
    id: i.id,
    url: i.url,
    nombre: i.descripcion || '',
  })),
  cargadaCesvi: v.cargadaCesvi,
  cargadaCesviAt: v.cargadaCesviAt,
  usuario: v.autor,
  creadaAt: v.createAt,
  actualizadaAt: v.updateAt,
});

const aBackend = (data) => ({
  descripcionGeneral: data.descripcion,
  detalles: data.detalles.map((d) => ({
    pieza: d.pieza,
    accion: ACCION_A_BACK[d.accion],
    gravedad: accionLlevaGravedad(d.accion) ? GRAVEDAD_A_BACK[d.gravedad] : null,
    // El PUT reemplaza la hoja completa: si no se mandan, la cantidad vuelve a 1 y la observación se pierde
    cantidad: d.cantidad ?? 1,
    observacion: d.observacion ?? null,
  })),
});

// filtro: valor de FILTROS_VALORACION → vistas de orden
// Con REACT_APP_USE_MOCK el mock (mock/mockApi.js) responde ya en la forma del front.
export async function getOrdenesPorFiltro(filtro) {
  if (USE_MOCK) return mock.getOrdenesPorFiltroValoracion(filtro);
  const ordenes = await http.get('/valoracion/ordenes', { params: { filtro: FILTRO_A_BACK[filtro] } });
  // El backend no manda el estado de valoración, pero es justo el filtro pedido.
  return ordenes.map((o) => ({ ...ordenDesdeBackend(o), estadoValoracion: filtro }));
}

// { 'Sin valorar': n, 'Sin cargar a CESVI': n, 'Cargadas a CESVI': n }
export async function getConteo() {
  if (USE_MOCK) return mock.getConteoValoracion();
  const c = await http.get('/valoracion/conteo');
  return {
    [FILTROS_VALORACION.SIN_VALORAR]: c.sinValorar,
    [FILTROS_VALORACION.SIN_CARGAR]: c.sinCargar,
    [FILTROS_VALORACION.CARGADAS]: c.cargadas,
  };
}

// Valoración de la orden, o null si todavía no tiene (el backend responde 404).
export async function getValoracion(idOrden) {
  if (USE_MOCK) return mock.getValoracion(idOrden);
  try {
    return desdeBackend(await http.get(`/orden/${idOrden}/valoracion`));
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}

// { descripcion, detalles:[{pieza,accion,gravedad,cantidad,observacion}] } — esNueva decide POST (crear) o PUT (editar).
// El PUT reemplaza la hoja completa: hay que mandar todas las piezas, no solo las nuevas.
// Hoja, fotos nuevas (archivos) y fotos a quitar (imagenesEliminar, solo al editar) van en una sola
// petición multipart: si una foto falla el backend no guarda nada (409) y la hoja queda como estaba.
export async function guardarValoracion(idOrden, data, esNueva, archivos = [], imagenesEliminar = []) {
  if (USE_MOCK) {
    return mock.guardarValoracion(idOrden, { ...data, archivos, imagenesEliminar: esNueva ? [] : imagenesEliminar }, getSessionUser());
  }
  const url = `/orden/${idOrden}/valoracion`;
  const datos = { ...aBackend(data), imagenesEliminar: esNueva ? [] : imagenesEliminar };
  const form = aFormData(datos, archivos);
  const guardada = esNueva ? await http.post(url, form) : await http.put(url, form);
  return desdeBackend(guardada);
}

export const marcarCargadaCesvi = (idOrden) =>
  USE_MOCK ? mock.marcarCargadaCesvi(idOrden) : http.patch(`/orden/${idOrden}/valoracion/cesvi`).then(desdeBackend);

// La descarga exige token, por eso se pide como blob y se previsualiza con un object URL.
export const getImagenBlob = (idImagen) =>
  USE_MOCK ? mock.getImagenValoracionBlob(idImagen) : http.get(`/valoracion/imagenes/${idImagen}`, { responseType: 'blob' });
