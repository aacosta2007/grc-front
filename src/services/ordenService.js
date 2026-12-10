import http, { USE_MOCK } from './httpClient';
import * as mock from './mock/mockApi';
import { getSessionUser } from './session';
import { aFormData } from './multipart';
import {
  COLUMNA_ASIGNADO,
  DIAS_ENTREGADAS_TABLERO,
  ESTADO_ORDEN,
  ETAPA_ENTREGADO_ID,
  TIPO_ORDEN,
  getEtapa,
} from '../utils/constants';

// Todas las funciones de órdenes devuelven la "vista de orden" enriquecida
// (ver src/services/README.md).

// Entregar una orden la deja CERRADA con fecha de entrega real; cerrarla sin entregar también la deja
// CERRADA, pero sin esa fecha. Entregada = tiene fecha de entrega real.
const estaEntregada = (o) => !!o.fechaDeEntregaReal;

// Columna del tablero: las órdenes activas con ingreso al taller están en la de su etapa (o "Asignado");
// las entregadas (CERRADA con fecha de entrega) van a "Entregado". El tablero pide solo las de los últimos
// días (GET /orden/entregadas), así que esta función no filtra por antigüedad.
const columnaDe = (o) => {
  if (!o.fechaIngresoReparacion) return null;
  if (estaEntregada(o) && o.estado !== ESTADO_ORDEN.CANCELADA) return getEtapa(ETAPA_ENTREGADO_ID)?.nombre ?? 'Entregado';
  if (o.estado !== ESTADO_ORDEN.ACTIVA) return null;
  return o.idEtapaActual ? getEtapa(o.idEtapaActual)?.nombre ?? o.nombreEtapaActual : COLUMNA_ASIGNADO.nombre;
};

// Adapta OrdenReparacionResponseDto del backend a la vista de orden. Los campos
// calculados (técnico actual, días, etapas visitadas y alertas) ya vienen del backend.
export const ordenDesdeBackend = (o) => {
  const v = o.vehiculo || {};
  const c = o.cliente || {};
  return {
    id: o.idOrdenReparacion,
    numero: o.idOrdenReparacion,
    placa: v.placa,
    vehiculo: { id: v.idVehiculo, marca: v.marca, modelo: v.modelo, anio: v.anio, color: v.color, vin: v.vin, activo: v.activo },
    vehiculoTexto: [`${v.marca || ''} ${v.modelo || ''}`.trim(), v.anio].filter(Boolean).join(' · '),
    cliente: { id: c.idPersona, nombre: c.nombreCompleto, documento: c.documento, celular: c.celular, correo: c.correo, activo: c.activo },
    estado: o.estado, // ACTIVA | CERRADA | CANCELADA
    entregada: estaEntregada(o),
    tipo: o.tipo || TIPO_ORDEN.NORMAL,
    idOrdenOrigen: o.idOrdenOrigen ?? null,
    garantias: o.garantias || [],
    valorada: !!o.valorada,
    cargadaCesvi: !!o.cargadaCesvi,
    motivoEstado: o.motivoEstado ?? null,
    fechaEstado: o.fechaEstado ?? null,
    ubicacionActual: o.ubicacionActual,
    idEtapaActual: o.idEtapaActual,
    etapaActual: o.nombreEtapaActual,
    columna: columnaDe(o),
    tecnicoActual: o.idTecnicoActual ? { id: o.idTecnicoActual, nombre: o.nombreTecnicoActual } : null,
    fechaInicioEtapa: o.fechaInicioEtapa,
    diasEnEtapa: o.diasEnEtapa,
    diasEnTaller: o.diasEnTaller,
    etapasVisitadas: o.etapasVisitadas || [],
    alertas: o.alertas || null,
    alerta: (o.alerta || 'NORMAL').toLowerCase(), // el backend manda VENCIDO | CRITICO | PROXIMO | NORMAL
    fechaCreacion: o.createAt,
    fechaIngresoCotizar: o.fechaIngresoCotizar,
    fechaIngresoReparacion: o.fechaIngresoReparacion,
    diasEstimadoEntrega: o.diasEstimadoEntrega,
    fechaEntregaEstimada: o.fechaDeEntregaEstimada,
    fechaEntregaReal: o.fechaDeEntregaReal,
    asesor: o.asesor,
    creador: o.usuarioCreador,
  };
};

// LocalDate de hoy en hora local ("YYYY-MM-DD"). toISOString() está en UTC: después de
// las 7 p. m. en Colombia ya sería "mañana" y el backend la rechaza por futura.
const hoyLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const getOrdenes = () => (USE_MOCK ? mock.getOrdenes() : http.get('/ordenes'));

export const getOrden = async (idOrden) => {
  if (USE_MOCK) return mock.getOrden(idOrden);
  return ordenDesdeBackend(await http.get(`/orden/${idOrden}`));
};

// Todas las órdenes de una placa (ACTIVA y CERRADA; el backend no devuelve las canceladas).
// Un vehículo puede tener varias órdenes activas a la vez (un siniestro distinto cada una).
export const getOrdenesDePlaca = async (placa) =>
  USE_MOCK
    ? mock.getOrdenesDePlaca(placa)
    : (await http.get(`/orden/placa/${encodeURIComponent(placa)}`)).map(ordenDesdeBackend);

// Orden de una placa, o null: primero la activa sin entregar, luego la más reciente.
export const buscarOrdenPorPlaca = async (placa) => {
  if (USE_MOCK) return mock.buscarOrdenPorPlaca(placa);
  const ordenes = await getOrdenesDePlaca(placa);
  if (!ordenes.length) return null;
  // Sin activa sin entregar: la más reciente (p. ej. la garantía sobre la original)
  const masReciente = ordenes.reduce((a, b) => (Number(b.id) > Number(a.id) ? b : a));
  return ordenes.find((o) => o.estado === ESTADO_ORDEN.ACTIVA && !o.entregada) || masReciente;
};

// Órdenes activas sin entregar que coinciden con el texto (placa, nombre del cliente o documento).
// Una placa puede tener varias órdenes activas: se devuelven todas. Se usa al agendar una cita.
// Backend: GET /orden/buscar?q= (máx. 20; filtra en el servidor). El mock filtra en el cliente.
const sinTildes = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const buscarOrdenesActivas = async (texto) => {
  const q = sinTildes(texto).trim();
  if (q.length < 2) return [];
  if (!USE_MOCK) return (await http.get('/orden/buscar', { params: { q: String(texto).trim() } })).map(ordenDesdeBackend);
  const todas = await mock.getOrdenes();
  const placa = q.replace(/[^a-z0-9]/g, '');
  return todas
    .filter((o) => o.estado === ESTADO_ORDEN.ACTIVA && !o.fechaEntregaReal)
    .filter(
      (o) =>
        (placa && sinTildes(o.placa).includes(placa)) ||
        sinTildes(o.cliente && o.cliente.nombre).includes(q) ||
        String((o.cliente && o.cliente.documento) || '').includes(q)
    )
    .slice(0, 8);
};

// Entregadas (CERRADA con fecha de entrega) de los últimos `dias` días, hoy incluido.
export const getEntregadasRecientes = async (dias = DIAS_ENTREGADAS_TABLERO) =>
  USE_MOCK
    ? mock.getEntregadasRecientes(dias)
    : (await http.get('/orden/entregadas', { params: { dias } })).map(ordenDesdeBackend);

// Tablero: órdenes activas con ingreso al taller (columna "Asignado" o la de su etapa) + la columna
// "Entregado" (entregadas de los últimos 7 días). Técnico, días y alertas ya vienen calculados.
export const getOrdenesKanban = async () => {
  if (USE_MOCK) return mock.getOrdenesKanban();
  const [activas, entregadas] = await Promise.all([http.get('/orden'), http.get('/orden/entregadas', { params: { dias: DIAS_ENTREGADAS_TABLERO } })]);
  return [...activas, ...entregadas].map(ordenDesdeBackend).filter((o) => o.columna);
};

// ── Módulo Órdenes (lista) ──

// { grupo: 'taller'|'fuera'|'cerradas'|'canceladas', valoracion: 'todas'|'valoradas'|'no_valoradas',
//   cierre: 'todas'|'entregadas'|'sin_entrega', q } → [vista de orden]. El backend ordena por alerta.
export const getListaOrdenes = async ({ grupo, valoracion = 'todas', cierre = 'todas', q = '' }) => {
  const texto = String(q || '').trim();
  const filtros = { grupo, valoracion, cierre, q: texto.length >= 2 ? texto : undefined };
  const lista = USE_MOCK ? await mock.getListaOrdenes(filtros) : await http.get('/orden/lista', { params: filtros });
  return USE_MOCK ? lista : lista.map(ordenDesdeBackend);
};

// { taller, fuera, cerradas, canceladas, valoracion: { taller: { valoradas, noValoradas }, … }, cierre: { entregadas, sinEntrega } }
// Responde a la búsqueda `q` (para avisar que la placa está en otra pestaña).
export const getConteos = async ({ q = '' } = {}) => {
  const texto = String(q || '').trim();
  const params = { q: texto.length >= 2 ? texto : undefined };
  return USE_MOCK ? mock.getConteos(params) : http.get('/orden/conteos', { params });
};

// Cancelar (ACTIVA sin entregar; motivo obligatorio ≤ 300). Solo ADMIN/GERENTE: el backend responde 403 al ASESOR.
export const cancelarOrden = async (idOrden, motivo) => {
  if (USE_MOCK) return mock.cancelarOrden(idOrden, motivo, getSessionUser());
  await http.delete(`/orden/${idOrden}`, { data: { motivo: String(motivo || '').trim() } });
  return null;
};

export const reactivarOrden = async (idOrden) =>
  USE_MOCK ? mock.reactivarOrden(idOrden, getSessionUser()) : ordenDesdeBackend(await http.patch(`/orden/${idOrden}/reactivar`));

// Cierre definitivo sin entregar el vehículo (pérdida total, retiro sin reparar).
export const cerrarSinEntregar = async (idOrden, motivo) =>
  USE_MOCK
    ? mock.cerrarSinEntregar(idOrden, motivo, getSessionUser())
    : ordenDesdeBackend(await http.patch(`/orden/${idOrden}/cerrar`, { motivo: String(motivo || '').trim() }));

// Orden nueva vinculada a una entregada. Devuelve la orden nueva.
export const abrirGarantia = async (idOrden, motivo) =>
  USE_MOCK
    ? mock.abrirGarantia(idOrden, motivo, getSessionUser())
    : ordenDesdeBackend(await http.post(`/orden/${idOrden}/garantia`, { motivo: String(motivo || '').trim() }));

// Cambia quién trae el vehículo (el vehículo de una orden no se cambia). Solo en ACTIVA sin entregar.
export const cambiarClienteOrden = async (idOrden, { idVehiculo, idCliente }) =>
  USE_MOCK
    ? mock.cambiarClienteOrden(idOrden, { idCliente })
    : ordenDesdeBackend(await http.put(`/orden/${idOrden}`, { idVehiculo, idCliente }));

// [{ id, idOrden, idEtapa, etapa, tecnico:{id,nombre}|null, usuario, fechaInicio, fechaFin }]
// Sale de OrdenEtapaFecha (GET /orden/{id}/etapas): trae el técnico y la fecha de fin reales.
export const getHistorialEtapas = async (idOrden) => {
  if (USE_MOCK) return mock.getHistorialEtapas(idOrden);
  const lista = await http.get(`/orden/${idOrden}/etapas`);
  return lista.map((e) => ({
    id: e.idOrdenEtapaFecha,
    idOrden: e.idOrdenReparacion,
    idEtapa: e.idEtapa,
    etapa: e.nombreEtapa,
    tecnico: e.idTecnico ? { id: e.idTecnico, nombre: e.nombreTecnico } : null,
    usuario: null,
    fechaInicio: e.fechaInicio,
    fechaFin: e.fechaFin,
  }));
};

// Las acciones de la ficha devuelven la orden completa: la respuesta del PATCH ya trae
// etapasVisitadas y los demás campos calculados, así que no hace falta volver a pedirla.
const patchYRecargar = async (idOrden, ruta, body) =>
  ordenDesdeBackend(await http.patch(`/orden/${idOrden}/${ruta}`, body));

// Igual, pero en multipart (datos + fotos): la nota y las fotos se guardan con la acción, todo o nada.
const patchMultipartYRecargar = (idOrden, ruta, datos, archivos) =>
  patchYRecargar(idOrden, ruta, aFormData(datos, archivos));

// Nota opcional de las fechas de ingreso: vacía viaja como null (no crea observación).
const notaONull = (nota) => (nota && nota.trim() ? nota.trim() : null);

// { idOrden, idEtapa, idTecnico (null solo en etapas sin técnico), nota, notificar, archivos:[File] }
export const cambiarEtapa = (data) =>
  USE_MOCK
    ? mock.cambiarEtapa(data, getSessionUser())
    : patchMultipartYRecargar(
        data.idOrden,
        'etapa',
        {
          idEtapaDestino: data.idEtapa,
          idTecnico: data.idTecnico,
          nota: data.nota,
          visibleCliente: data.notificar,
        },
        data.archivos
      );

// { nota, notificar, archivos } opcionales: si hay nota se crea la observación "Ingreso a cotizar".
export const marcarIngresoCotizar = (idOrden, { nota, notificar = false, archivos = [] } = {}) =>
  USE_MOCK
    ? mock.marcarIngresoCotizar(idOrden, { nota, notificar, archivos }, getSessionUser())
    : patchMultipartYRecargar(
        idOrden,
        'ingreso-cotizar',
        { fecha: hoyLocal(), nota: notaONull(nota), visibleCliente: !!notificar },
        archivos
      );

// Igual que marcarIngresoCotizar; la observación queda como "Ingreso al taller".
export const marcarIngresoReparacion = (idOrden, { nota, notificar = false, archivos = [] } = {}) =>
  USE_MOCK
    ? mock.marcarIngresoReparacion(idOrden, { nota, notificar, archivos }, getSessionUser())
    : patchMultipartYRecargar(
        idOrden,
        'ingreso-reparacion',
        { fecha: hoyLocal(), nota: notaONull(nota), visibleCliente: !!notificar },
        archivos
      );

export const marcarDiasEstimados = (idOrden, dias) =>
  USE_MOCK ? mock.marcarDiasEstimados(idOrden, dias) : patchYRecargar(idOrden, 'dias-estimados', { dias });

// { idOrden, nota, notificar, archivos } · marca la fecha de entrega real y la deja fuera del taller.
// La orden queda CERRADA (pasa a la columna "Entregado"). La nota, si viene, queda como observación de "Entrega".
export const entregarOrden = (data) =>
  USE_MOCK
    ? mock.entregarOrden(data, getSessionUser())
    : patchMultipartYRecargar(
        data.idOrden,
        'entregar-orden',
        { nota: data.nota, visibleCliente: data.notificar },
        data.archivos
      );

// ── Nueva orden ──

const clienteDesdeBackend = (c) => ({
  id: c.idPersona,
  nombre: c.nombreCompleto,
  documento: c.documento,
  celular: c.celular,
  correo: c.correo,
  activo: c.activo !== false,
});

// GET /vehiculo/placa/{placa} →
//   { vehiculo:{id,placa,marca,modelo,anio,color,vin,activo}, cliente:{id,nombre,documento,celular,correo,activo}|null } | null
export const buscarVehiculoPorPlaca = async (placa) => {
  if (USE_MOCK) return mock.buscarVehiculoPorPlaca(placa);
  try {
    const v = await http.get(`/vehiculo/placa/${placa}`);
    return {
      vehiculo: {
        id: v.idVehiculo,
        placa: v.placa,
        marca: v.marca,
        modelo: v.modelo,
        anio: v.anio,
        color: v.color,
        vin: v.vin,
        activo: v.activo !== false,
      },
      cliente: v.cliente ? clienteDesdeBackend(v.cliente) : null,
    };
  } catch (err) {
    if (err.status === 404) return null; // placa no registrada → el wizard pide crearla
    throw err;
  }
};

// GET /cliente/documento/{documento} → { id, nombre, documento, celular, correo, activo } | null
export const buscarClientePorDocumento = async (documento) => {
  if (USE_MOCK) return mock.buscarClientePorDocumento(documento);
  try {
    return clienteDesdeBackend(await http.get(`/cliente/documento/${documento}`));
  } catch (err) {
    if (err.status === 404) return null; // documento no registrado → el wizard pide crearlo
    throw err;
  }
};

// { placa, idCliente?, cliente?: {documento,nombre,celular,correo}, vehiculo?: {marca,modelo,anio,color,vin} }
// El backend crea el cliente y/o el vehículo si vienen en el payload, y luego la orden (transaccional).
export const crearOrden = async (payload) => {
  if (USE_MOCK) {
    const orden = await mock.crearOrden(payload, getSessionUser());
    return { id: orden.id };
  }
  const body = { placa: payload.placa };
  if (payload.idCliente) body.idCliente = payload.idCliente;
  if (payload.cliente) {
    body.cliente = {
      documento: payload.cliente.documento,
      nombreCompleto: payload.cliente.nombre,
      celular: payload.cliente.celular,
      correo: payload.cliente.correo || null,
    };
  }
  if (payload.vehiculo) {
    body.vehiculo = {
      marca: payload.vehiculo.marca,
      modelo: payload.vehiculo.modelo,
      anio: payload.vehiculo.anio ?? null,
      color: payload.vehiculo.color,
      vin: payload.vehiculo.vin || null,
    };
  }
  const orden = await http.post('/orden/nueva', body);
  return { id: orden.idOrdenReparacion };
};
