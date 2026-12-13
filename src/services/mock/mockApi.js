// Implementación simulada de la API REST. Replica las reglas de negocio del
// análisis de requisitos para que el front pueda probarse sin backend.
import { db, persist, nextId, delay } from './db';
import {
  ETAPA_ENTREGADO_ID, UBICACION, ESTADO_ORDEN, ETAPAS_CARGA, TIPO_ORDEN, DIAS_ENTREGADAS_TABLERO, MOTIVO_ORDEN_MAX,
  DIAS_PROXIMO_A_VENCER, accionLlevaGravedad, FILTROS_VALORACION, ROLES_ASIGNABLES, ROLES,
  getEtapa, etapaRequiereTecnico, TIPO_OBSERVACION, TIPO_OBSERVACION_LABEL, MSG_FOTOS_SIN_NOTA, FOTOS_MAX_CANTIDAD,
} from '../../utils/constants';
import { diffDias, addDias } from '../../utils/format';
import { fotosInventarioDeOrden } from './inventarioMock';
import { dataUrlABlob } from './placeholders';
import { cancelarCitasProgramadasDeOrden, completarCitaDeOrden } from './agendaMock';

// Inventario de ingreso (implementado aparte para no crecer este archivo)
export {
  getCatalogoInventario,
  getInventario,
  crearInventario,
  eliminarInventario,
  getImagenInventarioBlob,
  getFirmaInventarioBlob,
} from './inventarioMock';

const clone = (x) => JSON.parse(JSON.stringify(x));
const now = () => new Date().toISOString();

class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const usuarioPublico = ({ password, ...u }) => u;
const nombreUsuario = (id) => (db.usuarios.find((u) => u.id === id) || {}).nombre || '—';
const tecnicoMin = (id) => {
  const t = db.tecnicos.find((x) => x.id === id);
  return t ? { id: t.id, nombre: t.nombre, activo: t.activo, especialidad: t.especialidad } : null;
};

function registrarMovimiento(orden, tipo, texto) {
  const veh = db.vehiculos.find((v) => v.id === orden.idVehiculo);
  db.movimientos.unshift({
    id: nextId(db.movimientos), fecha: now(), idOrden: orden.id, placa: veh ? veh.placa : '', tipo, texto,
  });
}

function notificarCliente(orden, mensaje) {
  // Fase asíncrona simulada (@Async en el backend): un fallo no revierte el cambio.
  db.notificaciones.push({ id: nextId(db.notificaciones), idOrden: orden.id, mensaje, estado: 'ENVIADO', fecha: now() });
}

// Fotos del mock: se guardan como data-URL (persisten en localStorage, a diferencia de un object URL).
const leerComoDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

const imagenesDesdeArchivos = (archivos = [], prefijo = 'obs') =>
  Promise.all(
    (archivos || []).map(async (f, i) => ({ id: i + 1, url: await leerComoDataUrl(f), nombre: f.name || `${prefijo}_${i + 1}.jpg` }))
  );

// Fotos sin nota → 409, como el backend
const validarNotaFotos = (nota, archivos) => {
  if ((archivos || []).length && !(nota && nota.trim())) throw new ApiError(MSG_FOTOS_SIN_NOTA, 409);
};

// Etiqueta de una observación: nombre de la etapa, o la del tipo si no tiene etapa
const etiquetaObservacion = (o) =>
  o.tipo && o.tipo !== TIPO_OBSERVACION.ETAPA
    ? TIPO_OBSERVACION_LABEL[o.tipo]
    : (getEtapa(o.idEtapa) || {}).nombre || TIPO_OBSERVACION_LABEL.ENTREGA;

// ─────────────────────────── Vista enriquecida de orden ───────────────────────────

export function calcularAlertas(orden, etapaAbierta) {
  const entregado = !!orden.fechaEntregaReal;
  const enReparacion = !!orden.fechaIngresoReparacion && !entregado && orden.estado === ESTADO_ORDEN.ACTIVA;
  const diasParaEntrega = orden.fechaEntregaEstimada ? diffDias(new Date(), orden.fechaEntregaEstimada) : null;
  const vencido = enReparacion && diasParaEntrega !== null && diasParaEntrega < 0;
  const etapa = getEtapa(orden.idEtapaActual);
  const diasEnEtapa = etapaAbierta ? diffDias(etapaAbierta.fechaInicio) : null;
  const superaLimite =
    enReparacion && etapa && etapa.diasLimiteCritico != null && diasEnEtapa != null && diasEnEtapa > etapa.diasLimiteCritico;
  const critico = superaLimite && !vencido; // Vencida prevalece sobre Crítica
  const proximo = enReparacion && diasParaEntrega !== null && diasParaEntrega >= 0 && diasParaEntrega <= DIAS_PROXIMO_A_VENCER;
  const proceso = enReparacion && !vencido;
  return {
    critico, vencido, proximo, proceso,
    enTaller: orden.estado === ESTADO_ORDEN.ACTIVA && orden.ubicacionActual === UBICACION.EN_TALLER,
    fuera: orden.estado === ESTADO_ORDEN.ACTIVA && orden.ubicacionActual !== UBICACION.EN_TALLER,
    diasParaEntrega,
  };
}

function vistaOrden(orden) {
  const veh = db.vehiculos.find((v) => v.id === orden.idVehiculo) || {};
  const cli = db.clientes.find((c) => c.id === orden.idCliente) || {};
  const hist = db.historialEtapas
    .filter((h) => h.idOrden === orden.id)
    .sort((a, b) => new Date(a.fechaInicio) - new Date(b.fechaInicio));
  const abierta = hist.find((h) => h.fechaFin === null && h.idEtapa === orden.idEtapaActual) || null;
  const etapa = getEtapa(orden.idEtapaActual);
  const alertas = calcularAlertas(orden, abierta);
  const entregado = !!orden.fechaEntregaReal;
  const activa = orden.estado === ESTADO_ORDEN.ACTIVA;

  // Tablero: activas con ingreso al taller (su etapa o "Asignado") y entregadas (CERRADA con fecha de entrega)
  let columna = null;
  if (orden.fechaIngresoReparacion && entregado && orden.estado !== ESTADO_ORDEN.CANCELADA) columna = 'Entregado';
  else if (orden.fechaIngresoReparacion && activa) columna = etapa ? etapa.nombre : 'Asignado';

  const fechaInicioEtapa = abierta ? abierta.fechaInicio : (columna === 'Asignado' ? orden.fechaIngresoReparacion : null);

  let alerta = 'normal';
  if (entregado) alerta = 'completado';
  else if (alertas.vencido || alertas.critico) alerta = alertas.vencido ? 'vencido' : 'critico';
  else if (alertas.proximo) alerta = 'proximo';

  const ultimoHist = hist[hist.length - 1];
  const entregada = !!orden.fechaEntregaReal;
  const valoracion = db.valoraciones.find((v) => v.idOrden === orden.id);

  return {
    ...clone(orden),
    numero: orden.id,
    placa: veh.placa,
    vehiculoTexto: `${veh.marca} ${veh.modelo}${veh.anio ? ` · ${veh.anio}` : ''}`,
    vehiculo: { id: veh.id, marca: veh.marca, modelo: veh.modelo, anio: veh.anio, color: veh.color, vin: veh.vin, activo: veh.activo !== false },
    cliente: { ...clone(cli), activo: cli.activo !== false },
    etapaActual: etapa ? etapa.nombre : null,
    columna,
    tecnicoActual: abierta ? tecnicoMin(abierta.idTecnico) : null,
    fechaInicioEtapa,
    diasEnEtapa: fechaInicioEtapa ? diffDias(fechaInicioEtapa) : null,
    // Congelado al entregar o cerrar
    diasEnTaller: orden.fechaIngresoReparacion
      ? diffDias(orden.fechaIngresoReparacion, orden.fechaEntregaReal || orden.fechaEstado || undefined)
      : null,
    fechaEntregaReal: orden.fechaEntregaReal || null,
    entregada,
    tipo: orden.tipo || TIPO_ORDEN.NORMAL,
    idOrdenOrigen: orden.idOrdenOrigen || null,
    garantias: db.ordenes.filter((x) => x.idOrdenOrigen === orden.id).map((x) => x.id),
    valorada: !!valoracion,
    cargadaCesvi: !!(valoracion && valoracion.cargadaCesvi),
    motivoEstado: orden.motivoEstado || null,
    fechaEstado: orden.fechaEstado || null,
    etapasVisitadas: [...new Set(hist.map((h) => h.idEtapa))],
    asesor: ultimoHist ? nombreUsuario(ultimoHist.idUsuario) : nombreUsuario(orden.idUsuarioCreador),
    creador: nombreUsuario(orden.idUsuarioCreador),
    alertas,
    alerta,
    estadoValoracion: !valoracion ? FILTROS_VALORACION.SIN_VALORAR : valoracion.cargadaCesvi ? FILTROS_VALORACION.CARGADAS : FILTROS_VALORACION.SIN_CARGAR,
  };
}

const getOrdenRaw = (idOrden) => {
  const o = db.ordenes.find((x) => x.id === Number(idOrden));
  if (!o) throw new ApiError('Orden no encontrada', 404);
  return o;
};

// ─────────────────────────── Autenticación ───────────────────────────

export async function login(correo, password) {
  await delay(350);
  const u = db.usuarios.find((x) => x.correo.toLowerCase() === String(correo).trim().toLowerCase());
  // Mensaje genérico: no revela si falló el correo o la contraseña.
  if (!u || u.password !== password || !u.activo || u.rol === ROLES.TECNICO) {
    throw new ApiError('Credenciales inválidas. Verifica tus datos e inténtalo de nuevo.', 401);
  }
  return { token: `mock-token-${u.id}-${Date.now()}`, usuario: usuarioPublico(u) };
}

// ─────────────────────────── Consola global (superadmin) ───────────────────────────

const nextIdTaller = () => db.talleres.reduce((max, t) => Math.max(max, t.idTaller), 0) + 1;

const usuarioBackend = (u) => ({
  idUsuario: u.id,
  nombre: u.nombre,
  email: u.correo,
  rol: u.rol,
  activo: u.activo,
  idTaller: u.idTaller ?? null,
  nombreTaller: u.nombreTaller ?? null,
});

const validarTaller = (t, idActual = null) => {
  if (!t.nombre || !t.nombre.trim()) throw new ApiError('El nombre del taller es obligatorio');
  if (db.talleres.some((x) => x.nombre.toLowerCase() === t.nombre.trim().toLowerCase() && x.idTaller !== idActual)) {
    throw new ApiError('Ya existe un taller con ese nombre');
  }
  if (t.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t.correo)) throw new ApiError('Correo inválido');
};

export async function getTalleres() {
  await delay();
  return db.talleres.map(clone);
}

export async function getTaller(id) {
  await delay();
  const t = db.talleres.find((x) => x.idTaller === Number(id));
  if (!t) throw new ApiError('Taller no encontrado', 404);
  return clone(t);
}

export async function crearTaller(data) {
  await delay();
  validarTaller(data);
  const t = {
    idTaller: nextIdTaller(),
    nombre: data.nombre.trim(),
    rif: (data.rif || '').trim() || null,
    correo: (data.correo || '').trim() || null,
    telefono: (data.telefono || '').trim() || null,
    activo: true,
  };
  db.talleres.push(t);
  persist();
  return clone(t);
}

export async function actualizarTaller(id, data) {
  await delay();
  const t = db.talleres.find((x) => x.idTaller === Number(id));
  if (!t) throw new ApiError('Taller no encontrado', 404);
  validarTaller(data, t.idTaller);
  Object.assign(t, {
    nombre: data.nombre.trim(),
    rif: (data.rif || '').trim() || null,
    correo: (data.correo || '').trim() || null,
    telefono: (data.telefono || '').trim() || null,
  });
  persist();
  return clone(t);
}

export async function suspenderTaller(id) {
  await delay();
  const t = db.talleres.find((x) => x.idTaller === Number(id));
  if (!t) throw new ApiError('Taller no encontrado', 404);
  t.activo = false;
  persist();
  return clone(t);
}

export async function reactivarTaller(id) {
  await delay();
  const t = db.talleres.find((x) => x.idTaller === Number(id));
  if (!t) throw new ApiError('Taller no encontrado', 404);
  t.activo = true;
  persist();
  return clone(t);
}

export async function getUsuariosDeTaller(id) {
  await delay();
  return db.usuarios.filter((u) => u.idTaller === Number(id)).map(usuarioBackend);
}

// { nombre, correo, rol, password }
export async function crearUsuarioEnTaller(idTaller, data) {
  await delay();
  const taller = db.talleres.find((t) => t.idTaller === Number(idTaller));
  if (!taller) throw new ApiError('Taller no encontrado', 404);
  validarUsuario(data);
  const u = {
    id: nextId(db.usuarios),
    nombre: data.nombre.trim(),
    correo: data.correo.trim().toLowerCase(),
    rol: data.rol,
    activo: true,
    password: data.password,
    idTaller: taller.idTaller,
    nombreTaller: taller.nombre,
  };
  db.usuarios.push(u);
  persist();
  return usuarioBackend(u);
}

export async function getDashboard() {
  await delay();
  const r = await getResumenDashboard();
  const talleres = db.talleres.map((t) => {
    const servi = t.idTaller === 1;
    return {
      idTaller: t.idTaller,
      nombre: t.nombre,
      activo: t.activo,
      ordenesActivas: servi ? r.enTaller + r.fuera : 0,
      enTaller: servi ? r.enTaller : 0,
      fuera: servi ? r.fuera : 0,
      criticos: servi ? r.criticos : 0,
      vencidos: servi ? r.vencidos : 0,
      proximos: servi ? r.proximos : 0,
      enProceso: servi ? r.enProceso : 0,
      entregadasMes: 0,
      usuariosActivos: db.usuarios.filter((u) => u.idTaller === t.idTaller && u.activo).length,
      tecnicosActivos: servi ? db.tecnicos.filter((x) => x.activo).length : 0,
      vehiculos: servi ? db.vehiculos.length : 0,
      clientes: servi ? db.clientes.length : 0,
    };
  });
  const suma = (campo) => talleres.reduce((acc, t) => acc + t[campo], 0);
  return {
    ordenesActivas: suma('ordenesActivas'),
    enTaller: suma('enTaller'),
    fuera: suma('fuera'),
    criticos: suma('criticos'),
    vencidos: suma('vencidos'),
    proximos: suma('proximos'),
    enProceso: suma('enProceso'),
    entregadasMes: suma('entregadasMes'),
    talleres,
  };
}

// ─────────────────────────── Órdenes ───────────────────────────

export async function getOrdenes() {
  await delay();
  return db.ordenes.map(vistaOrden).sort((a, b) => b.id - a.id);
}

export async function getOrden(idOrden) {
  await delay();
  return vistaOrden(getOrdenRaw(idOrden));
}

// Órdenes de una placa: ACTIVA y CERRADA (como el backend, no devuelve las canceladas), de la más reciente a la más antigua
export async function getOrdenesDePlaca(placa) {
  await delay();
  const veh = db.vehiculos.find((v) => v.placa === String(placa).toUpperCase());
  if (!veh) return [];
  return db.ordenes
    .filter((o) => o.idVehiculo === veh.id && o.estado !== ESTADO_ORDEN.CANCELADA)
    .sort((a, b) => b.id - a.id)
    .map(vistaOrden);
}

// Orden más reciente de una placa (activa sin entregar si existe)
export async function buscarOrdenPorPlaca(placa) {
  const ordenes = await getOrdenesDePlaca(placa);
  if (!ordenes.length) return null;
  // Sin activa sin entregar: la más reciente (p. ej. la garantía sobre la original)
  const masReciente = ordenes.reduce((a, b) => (Number(b.id) > Number(a.id) ? b : a));
  return ordenes.find((o) => o.estado === ESTADO_ORDEN.ACTIVA && !o.entregada) || masReciente;
}

// Entregadas (CERRADA con fecha de entrega) de los últimos `dias` días, hoy incluido
export async function getEntregadasRecientes(dias) {
  await delay();
  return db.ordenes
    .filter((o) => o.estado === ESTADO_ORDEN.CERRADA && o.fechaEntregaReal && (dias == null || diffDias(o.fechaEntregaReal) <= Number(dias) - 1))
    .map(vistaOrden)
    .sort((a, b) => new Date(b.fechaEntregaReal) - new Date(a.fechaEntregaReal));
}

export async function getOrdenesKanban() {
  await delay();
  const vistas = db.ordenes.map(vistaOrden).filter((o) => o.columna !== null);
  return vistas.filter((o) => !o.entregada || diffDias(o.fechaEntregaReal) <= DIAS_ENTREGADAS_TABLERO - 1);
}

// ── Módulo Órdenes ──

const sinTildes = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Mismo criterio del backend: placa, id de OT, nombre o documento del cliente, sin tildes ni mayúsculas
const coincideBusqueda = (o, q) => {
  const texto = sinTildes(q).trim();
  if (texto.length < 2) return true;
  const compacto = texto.replace(/[^a-z0-9]/g, '');
  const campos = [o.placa, String(o.id), `ot ${o.id}`, o.cliente.nombre, o.cliente.documento].map(sinTildes);
  return texto.split(/\s+/).every((w) => campos.some((c) => c.includes(w))) || (!!compacto && sinTildes(o.placa).includes(compacto));
};

const grupoDe = (o) => {
  if (o.estado === ESTADO_ORDEN.CANCELADA) return 'canceladas';
  if (o.estado === ESTADO_ORDEN.CERRADA) return 'cerradas';
  return o.ubicacionActual === UBICACION.EN_TALLER ? 'taller' : 'fuera';
};

const PRIORIDAD_ALERTA = { critico: 0, vencido: 0, proximo: 1 };

// GET /orden/lista: { grupo, valoracion, cierre, q } → vistas de orden. Por alerta (crítico/vencido, próximo, resto)
// y luego la más reciente; en cerradas/canceladas, por fecha de cierre; máx. 200.
export async function getListaOrdenes({ grupo, valoracion = 'todas', cierre = 'todas', q = '' }) {
  await delay();
  if (!['taller', 'fuera', 'cerradas', 'canceladas'].includes(grupo)) throw new ApiError('El grupo no es válido', 400);
  let lista = db.ordenes.map(vistaOrden).filter((o) => grupoDe(o) === grupo && coincideBusqueda(o, q));
  if (grupo === 'taller' || grupo === 'fuera') {
    if (valoracion === 'valoradas') lista = lista.filter((o) => o.valorada);
    else if (valoracion === 'no_valoradas') lista = lista.filter((o) => !o.valorada);
    lista.sort((a, b) => (PRIORIDAD_ALERTA[a.alerta] ?? 2) - (PRIORIDAD_ALERTA[b.alerta] ?? 2) || new Date(b.fechaCreacion) - new Date(a.fechaCreacion));
  } else {
    if (grupo === 'cerradas') {
      if (cierre === 'entregadas') lista = lista.filter((o) => o.entregada);
      else if (cierre === 'sin_entrega') lista = lista.filter((o) => !o.entregada);
    }
    lista.sort((a, b) => new Date(b.fechaEntregaReal || b.fechaEstado || 0) - new Date(a.fechaEntregaReal || a.fechaEstado || 0));
  }
  return lista.slice(0, 200);
}

export async function getConteos({ q = '' } = {}) {
  await delay();
  const vistas = db.ordenes.map(vistaOrden).filter((o) => coincideBusqueda(o, q));
  const en = (g) => vistas.filter((o) => grupoDe(o) === g);
  const val = (g) => ({ valoradas: en(g).filter((o) => o.valorada).length, noValoradas: en(g).filter((o) => !o.valorada).length });
  const cerradas = en('cerradas');
  return {
    taller: en('taller').length,
    fuera: en('fuera').length,
    cerradas: cerradas.length,
    canceladas: en('canceladas').length,
    valoracion: { taller: val('taller'), fuera: val('fuera'), cerradas: val('cerradas'), canceladas: val('canceladas') },
    cierre: { entregadas: cerradas.filter((o) => o.entregada).length, sinEntrega: cerradas.filter((o) => !o.entregada).length },
  };
}

// Nota interna de la orden (tipo TALLER): sin etapa, fechas ni ubicación
function observacionDeTaller(orden, texto, usuario) {
  db.observaciones.push({
    id: nextId(db.observaciones), idOrden: orden.id, idEtapa: null, tipo: TIPO_OBSERVACION.TALLER,
    idUsuario: usuario ? usuario.id : null, fecha: now(), texto, visibleCliente: false,
    ubicacion: orden.ubicacionActual || UBICACION.EN_TALLER, imagenes: [],
  });
}

const validarMotivo = (motivo) => {
  const m = String(motivo || '').trim();
  if (!m) throw new ApiError('El motivo es obligatorio', 400);
  if (m.length > MOTIVO_ORDEN_MAX) throw new ApiError(`El motivo admite máximo ${MOTIVO_ORDEN_MAX} caracteres`, 400);
  return m;
};

const soloActivaSinEntregar = (orden, accion) => {
  if (orden.estado !== ESTADO_ORDEN.ACTIVA) throw new ApiError(`Solo se puede ${accion} una orden activa`, 409);
  if (orden.fechaEntregaReal) throw new ApiError(`Una orden entregada no se puede ${accion}`, 409);
};

// Cierra la etapa abierta (completada = false) y cancela las citas programadas
function cerrarEtapaYCitas(orden, ts, motivo, usuario) {
  db.historialEtapas.filter((h) => h.idOrden === orden.id && h.fechaFin === null).forEach((h) => { h.fechaFin = ts; });
  cancelarCitasProgramadasDeOrden(orden.id, motivo, usuario);
}

// DELETE /orden/{id}: solo ADMIN/GERENTE (el ASESOR recibe 403)
export async function cancelarOrden(idOrden, motivo, usuario) {
  await delay();
  if (usuario && usuario.rol === ROLES.ASESOR) throw new ApiError('Solo un ADMIN o GERENTE puede cancelar una orden', 403);
  const orden = getOrdenRaw(idOrden);
  soloActivaSinEntregar(orden, 'cancelar');
  const m = validarMotivo(motivo);
  const ts = now();
  cerrarEtapaYCitas(orden, ts, m, usuario);
  orden.estado = ESTADO_ORDEN.CANCELADA;
  orden.motivoEstado = m;
  orden.fechaEstado = ts;
  observacionDeTaller(orden, `Orden cancelada. Motivo: ${m}`, usuario);
  registrarMovimiento(orden, 'ORDEN_CANCELADA', `Orden cancelada · ${m}`);
  persist();
  return null;
}

export async function reactivarOrden(idOrden, usuario) {
  await delay();
  if (usuario && usuario.rol === ROLES.ASESOR) throw new ApiError('Solo un ADMIN o GERENTE puede reactivar una orden', 403);
  const orden = getOrdenRaw(idOrden);
  if (orden.estado !== ESTADO_ORDEN.CANCELADA) throw new ApiError('Solo se puede reactivar una orden cancelada', 409);
  const veh = db.vehiculos.find((v) => v.id === orden.idVehiculo);
  const cli = db.clientes.find((c) => c.id === orden.idCliente);
  if ((veh && veh.activo === false) || (cli && cli.activo === false)) throw new ApiError('El vehículo o el cliente están desactivados: reactívalos primero', 409);
  orden.estado = ESTADO_ORDEN.ACTIVA;
  orden.motivoEstado = null;
  orden.fechaEstado = null;
  observacionDeTaller(orden, 'Orden reactivada', usuario);
  registrarMovimiento(orden, 'ORDEN_REACTIVADA', 'Orden reactivada');
  persist();
  return vistaOrden(orden);
}

// PATCH /orden/{id}/cerrar: pérdida total, retiro sin reparar (CERRADA sin fecha de entrega)
export async function cerrarSinEntregar(idOrden, motivo, usuario) {
  await delay();
  const orden = getOrdenRaw(idOrden);
  soloActivaSinEntregar(orden, 'cerrar');
  const m = validarMotivo(motivo);
  const ts = now();
  cerrarEtapaYCitas(orden, ts, m, usuario);
  orden.estado = ESTADO_ORDEN.CERRADA;
  orden.fechaEntregaReal = null;
  orden.ubicacionActual = UBICACION.FUERA_DE_TALLER;
  orden.motivoEstado = m;
  orden.fechaEstado = ts;
  observacionDeTaller(orden, `Orden cerrada sin entrega. Motivo: ${m}`, usuario);
  registrarMovimiento(orden, 'ORDEN_CERRADA', `Orden cerrada sin entrega · ${m}`);
  persist();
  return vistaOrden(orden);
}

// POST /orden/{id}/garantia → la orden nueva (ACTIVA, tipo GARANTIA, mismo vehículo y cliente)
export async function abrirGarantia(idOrden, motivo, usuario) {
  await delay();
  const origen = getOrdenRaw(idOrden);
  if (origen.estado !== ESTADO_ORDEN.CERRADA || !origen.fechaEntregaReal) throw new ApiError('Solo una orden entregada admite garantía', 409);
  const m = validarMotivo(motivo);
  const veh = db.vehiculos.find((v) => v.id === origen.idVehiculo);
  const cli = db.clientes.find((c) => c.id === origen.idCliente);
  if ((veh && veh.activo === false) || (cli && cli.activo === false)) throw new ApiError('El vehículo o el cliente están desactivados: reactívalos primero', 409);
  const nueva = {
    id: nextId(db.ordenes), idVehiculo: origen.idVehiculo, idCliente: origen.idCliente, estado: ESTADO_ORDEN.ACTIVA,
    tipo: TIPO_ORDEN.GARANTIA, idOrdenOrigen: origen.id, motivoEstado: null, fechaEstado: null, fechaEntregaReal: null,
    ubicacionActual: UBICACION.FUERA_DE_TALLER, idEtapaActual: null, fechaCreacion: now(),
    fechaIngresoCotizar: null, fechaIngresoReparacion: null, diasEstimadoEntrega: null, fechaEntregaEstimada: null,
    idUsuarioCreador: usuario ? usuario.id : null, siniestro: null,
  };
  db.ordenes.push(nueva);
  observacionDeTaller(nueva, `Garantía de la OT ${origen.id}. Motivo: ${m}`, usuario);
  observacionDeTaller(origen, `Se abrió la garantía OT ${nueva.id}. Motivo: ${m}`, usuario);
  registrarMovimiento(nueva, 'ORDEN_CREADA', `Garantía de la OT ${origen.id} creada por ${usuario ? usuario.nombre : '—'}`);
  persist();
  return vistaOrden(nueva);
}

// PUT /orden/{id}: cambia el cliente (el vehículo no cambia). Solo ACTIVA sin entregar.
export async function cambiarClienteOrden(idOrden, { idCliente }) {
  await delay();
  const orden = getOrdenRaw(idOrden);
  soloActivaSinEntregar(orden, 'editar');
  const cli = db.clientes.find((c) => c.id === Number(idCliente));
  if (!cli) throw new ApiError('Cliente no encontrado', 404);
  if (cli.activo === false) throw new ApiError('El cliente está desactivado: reactívalo primero', 409);
  orden.idCliente = cli.id;
  persist();
  return vistaOrden(orden);
}

// POST /cliente: alta de un cliente nuevo (p. ej. al cambiar quién trae el vehículo de una orden)
export async function crearCliente({ documento, nombre, celular, correo }) {
  await delay();
  if (!/^\d{6,10}$/.test(documento || '')) throw new ApiError('Documento inválido (solo cédula colombiana)', 400);
  if (db.clientes.some((x) => x.documento === documento)) throw new ApiError('Ya existe un cliente con ese documento', 409);
  const nuevo = { id: nextId(db.clientes), nombre: String(nombre || '').trim(), documento, celular: String(celular || '').trim(), correo: String(correo || '').trim() || null };
  db.clientes.push(nuevo);
  persist();
  return { ...clone(nuevo), activo: true };
}

// PUT /cliente/{id}: nombre, celular y correo (aplica a todas sus órdenes)
export async function actualizarCliente(idCliente, { nombre, celular, correo }) {
  await delay();
  const cli = db.clientes.find((c) => c.id === Number(idCliente));
  if (!cli) throw new ApiError('Cliente no encontrado', 404);
  if (!String(nombre || '').trim() || !/^[\p{L} ]+$/u.test(String(nombre).trim())) throw new ApiError('El nombre solo puede contener letras y espacios', 400);
  const digitos = String(celular || '').replace(/\D/g, '');
  if (digitos.length < 10 || digitos.length > 15) throw new ApiError('El celular debe tener entre 10 y 15 dígitos', 400);
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(correo).trim())) throw new ApiError('El correo no tiene un formato válido', 400);
  Object.assign(cli, { nombre: String(nombre).trim(), celular: String(celular).trim(), correo: String(correo || '').trim() || null });
  persist();
  return { ...clone(cli), activo: cli.activo !== false };
}

export async function getHistorialEtapas(idOrden) {
  await delay();
  return db.historialEtapas
    .filter((h) => h.idOrden === Number(idOrden))
    .sort((a, b) => new Date(a.fechaInicio) - new Date(b.fechaInicio))
    .map((h) => ({ ...clone(h), etapa: getEtapa(h.idEtapa).nombre, tecnico: tecnicoMin(h.idTecnico), usuario: nombreUsuario(h.idUsuario) }));
}

// cambiarEtapa(idEtapa, idUsuario, idTecnico) — transaccional + notificación asíncrona
export async function cambiarEtapa({ idOrden, idEtapa, idTecnico = null, nota = '', notificar = false, archivos = [] }, usuario) {
  await delay(300);
  validarNotaFotos(nota, archivos);
  const orden = getOrdenRaw(idOrden);
  const destino = getEtapa(idEtapa);
  if (!destino || destino.id === ETAPA_ENTREGADO_ID) throw new ApiError('Etapa destino inválida');
  if (orden.estado !== ESTADO_ORDEN.ACTIVA || orden.fechaEntregaReal) throw new ApiError('La orden debe estar activa y sin entregar', 409);
  if (!orden.fechaIngresoReparacion) throw new ApiError('La orden aún no tiene fecha de ingreso al taller');
  const visitadas = db.historialEtapas.filter((h) => h.idOrden === orden.id).map((h) => h.idEtapa);
  if (visitadas.includes(destino.id)) throw new ApiError('La orden ya pasó por esa etapa');
  if (etapaRequiereTecnico(destino.id)) {
    const t = db.tecnicos.find((x) => x.id === Number(idTecnico));
    if (!t || !t.activo) throw new ApiError('Selecciona un técnico activo');
    if (t.especialidad !== destino.especialidad) throw new ApiError('El técnico no corresponde a la especialidad de la etapa');
  }

  const anterior = getEtapa(orden.idEtapaActual);
  const imagenes = await imagenesDesdeArchivos(archivos);
  const ts = now();
  db.historialEtapas
    .filter((h) => h.idOrden === orden.id && h.fechaFin === null)
    .forEach((h) => { h.fechaFin = ts; });
  db.historialEtapas.push({
    id: nextId(db.historialEtapas), idOrden: orden.id, idEtapa: destino.id,
    idTecnico: etapaRequiereTecnico(destino.id) ? Number(idTecnico) : null,
    idUsuario: usuario ? usuario.id : null, fechaInicio: ts, fechaFin: null,
  });
  orden.idEtapaActual = destino.id;
  if (nota && nota.trim()) {
    db.observaciones.push({
      id: nextId(db.observaciones), idOrden: orden.id, idEtapa: destino.id,
      tipo: TIPO_OBSERVACION.ETAPA, idUsuario: usuario ? usuario.id : null,
      fecha: ts, texto: nota.trim(), visibleCliente: !!notificar,
      ubicacion: UBICACION.EN_TALLER, imagenes,
    });
  }
  const tec = tecnicoMin(Number(idTecnico));
  registrarMovimiento(
    orden, 'CAMBIO_ETAPA',
    `Pasó de ${anterior ? anterior.nombre : 'Asignado'} a ${destino.nombre}` +
      (tec && etapaRequiereTecnico(destino.id) ? ` · técnico ${tec.nombre}` : '') +
      (notificar ? ' · cliente notificado por WhatsApp' : '')
  );
  persist();
  if (notificar) {
    setTimeout(() => {
      notificarCliente(orden, `Su vehículo pasó a ${destino.nombre}.${nota ? ` ${nota}` : ''}`);
      persist();
    }, 0);
  }
  return vistaOrden(orden);
}

// { idOrden, nota, notificar, archivos } · la entrega deja la orden CERRADA con fecha de entrega real
export async function entregarOrden({ idOrden, nota = '', notificar = false, archivos = [] }, usuario) {
  await delay(300);
  validarNotaFotos(nota, archivos);
  const orden = getOrdenRaw(idOrden);
  if (orden.estado !== ESTADO_ORDEN.ACTIVA) throw new ApiError('Solo se puede entregar una orden activa', 409);
  if (orden.fechaEntregaReal) throw new ApiError('La orden ya fue entregada', 409);
  if (!orden.fechaIngresoReparacion) throw new ApiError('La orden aún no tiene fecha de ingreso al taller', 409);
  const imagenes = await imagenesDesdeArchivos(archivos);
  const ts = now();
  db.historialEtapas.filter((h) => h.idOrden === orden.id && h.fechaFin === null).forEach((h) => { h.fechaFin = ts; });
  orden.fechaEntregaReal = ts;
  orden.ubicacionActual = UBICACION.FUERA_DE_TALLER;
  orden.estado = ESTADO_ORDEN.CERRADA;
  orden.fechaEstado = ts;
  if (nota && nota.trim()) {
    db.observaciones.push({
      id: nextId(db.observaciones), idOrden: orden.id, idEtapa: null, tipo: TIPO_OBSERVACION.ENTREGA,
      idUsuario: usuario ? usuario.id : null, fecha: ts, texto: nota.trim(), visibleCliente: !!notificar,
      ubicacion: UBICACION.FUERA_DE_TALLER, imagenes,
    });
  }
  completarCitaDeOrden(orden.id, 'ENTREGA', usuario);
  registrarMovimiento(orden, 'CAMBIO_ETAPA', `Vehículo entregado al cliente${notificar ? ' · cliente notificado por WhatsApp' : ''}`);
  persist();
  if (notificar) setTimeout(() => { notificarCliente(orden, 'Su vehículo fue entregado.'); persist(); }, 0);
  return vistaOrden(orden);
}

// Nota opcional (con fotos) → observación sin etapa del tipo indicado
async function observacionDeIngreso(orden, tipo, { nota, notificar, archivos }, usuario, ts) {
  if (!(nota && nota.trim())) return;
  db.observaciones.push({
    id: nextId(db.observaciones), idOrden: orden.id, idEtapa: null, tipo, idUsuario: usuario ? usuario.id : null,
    fecha: ts, texto: nota.trim(), visibleCliente: !!notificar, ubicacion: null,
    imagenes: await imagenesDesdeArchivos(archivos),
  });
  if (notificar) setTimeout(() => { notificarCliente(orden, nota.trim()); persist(); }, 0);
}

export async function marcarIngresoCotizar(idOrden, { nota = '', notificar = false, archivos = [] } = {}, usuario) {
  await delay();
  const orden = getOrdenRaw(idOrden);
  if (orden.fechaIngresoCotizar) throw new ApiError('La fecha de ingreso a cotizar ya fue marcada', 409);
  validarNotaFotos(nota, archivos);
  const ts = now();
  orden.fechaIngresoCotizar = ts;
  await observacionDeIngreso(orden, TIPO_OBSERVACION.INGRESO_COTIZAR, { nota, notificar, archivos }, usuario, ts);
  completarCitaDeOrden(orden.id, 'INGRESO_COTIZAR', usuario);
  registrarMovimiento(orden, 'FECHA', 'Fecha de ingreso a cotizar marcada');
  persist();
  return vistaOrden(orden);
}

export async function marcarIngresoReparacion(idOrden, { nota = '', notificar = false, archivos = [] } = {}, usuario) {
  await delay();
  const orden = getOrdenRaw(idOrden);
  if (orden.fechaIngresoReparacion) throw new ApiError('La fecha de ingreso al taller ya fue marcada', 409);
  validarNotaFotos(nota, archivos);
  const ts = now();
  orden.fechaIngresoReparacion = ts;
  orden.ubicacionActual = UBICACION.EN_TALLER;
  await observacionDeIngreso(orden, TIPO_OBSERVACION.INGRESO_TALLER, { nota, notificar, archivos }, usuario, ts);
  completarCitaDeOrden(orden.id, 'INGRESO_REPARACION', usuario);
  registrarMovimiento(orden, 'FECHA', 'Ingreso al taller registrado · queda en Asignado');
  persist();
  return vistaOrden(orden);
}

export async function marcarDiasEstimados(idOrden, dias) {
  await delay();
  const orden = getOrdenRaw(idOrden);
  const n = Number(dias);
  if (!orden.fechaIngresoReparacion) throw new ApiError('Primero marca la fecha de ingreso al taller');
  if (orden.diasEstimadoEntrega != null) throw new ApiError('Los días estimados ya fueron definidos');
  if (!Number.isInteger(n) || n <= 0) throw new ApiError('Ingresa un número de días válido');
  orden.diasEstimadoEntrega = n;
  orden.fechaEntregaEstimada = addDias(orden.fechaIngresoReparacion, n).toISOString();
  registrarMovimiento(orden, 'FECHA', `Días estimados de entrega marcados · ${n} días`);
  persist();
  return vistaOrden(orden);
}

// ─────────────────────────── Dashboard ───────────────────────────

export async function getResumenDashboard() {
  await delay();
  const vistas = db.ordenes.map(vistaOrden);
  const hoy = new Date().toDateString();
  return {
    enTaller: vistas.filter((o) => o.alertas.enTaller).length,
    ingresosHoy: vistas.filter((o) => o.fechaIngresoReparacion && new Date(o.fechaIngresoReparacion).toDateString() === hoy).length,
    fuera: vistas.filter((o) => o.alertas.fuera).length,
    criticos: vistas.filter((o) => o.alertas.critico).length,
    vencidos: vistas.filter((o) => o.alertas.vencido).length,
    proximos: vistas.filter((o) => o.alertas.proximo).length,
    enProceso: vistas.filter((o) => o.alertas.proceso).length,
  };
}

// tipo: 'critico' | 'vencido' | 'proximo' | 'proceso' | 'taller' | 'fuera'
export async function getOrdenesPorAviso(tipo) {
  await delay();
  const key = { taller: 'enTaller', fuera: 'fuera' }[tipo] || tipo;
  return db.ordenes.map(vistaOrden).filter((o) => o.alertas[key]);
}

export async function getMovimientosRecientes() {
  await delay();
  const limite = Date.now() - 24 * 60 * 60 * 1000;
  return clone(db.movimientos)
    .filter((m) => new Date(m.fecha).getTime() >= limite)
    .sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
}

export async function getCargaPorEtapa() {
  await delay();
  const vistas = db.ordenes.map(vistaOrden).filter((o) => o.estado === ESTADO_ORDEN.ACTIVA);
  return ETAPAS_CARGA.map((nombre) => ({ etapa: nombre, n: vistas.filter((o) => o.etapaActual === nombre).length }));
}

// ─────────────────────────── Nueva orden ───────────────────────────

export async function buscarVehiculoPorPlaca(placa) {
  await delay();
  const veh = db.vehiculos.find((v) => v.placa === String(placa).toUpperCase());
  if (!veh) return null;
  // Cliente de la última orden (cliente real); si no hay, el registrado al crear el vehículo
  const ultima = db.ordenes.filter((o) => o.idVehiculo === veh.id).sort((a, b) => b.id - a.id)[0];
  const cli = db.clientes.find((c) => c.id === (ultima ? ultima.idCliente : veh.idCliente));
  return {
    vehiculo: { ...clone(veh), activo: veh.activo !== false },
    cliente: cli ? { ...clone(cli), activo: cli.activo !== false } : null,
  };
}

export async function buscarClientePorDocumento(documento) {
  await delay();
  const cli = db.clientes.find((c) => c.documento === String(documento));
  return cli ? { ...clone(cli), activo: cli.activo !== false } : null;
}

// payload: { placa, idVehiculo?, vehiculo?: {marca, modelo, anio, color, vin},
//            idCliente?, cliente?: {documento, nombre, celular, correo} }
export async function crearOrden(payload, usuario) {
  await delay(350);
  const placa = String(payload.placa || '').toUpperCase();
  let veh = db.vehiculos.find((v) => v.placa === placa);
  let idCliente = payload.idCliente || null;
  if (veh && veh.activo === false) throw new ApiError('El vehículo está desactivado: un ADMIN o GERENTE debe reactivarlo', 409);
  const cliExistente = idCliente ? db.clientes.find((c) => c.id === Number(idCliente)) : null;
  if (cliExistente && cliExistente.activo === false) throw new ApiError('El cliente está desactivado: un ADMIN o GERENTE debe reactivarlo', 409);

  if (!idCliente) {
    const c = payload.cliente || {};
    if (!/^\d{6,10}$/.test(c.documento || '')) throw new ApiError('Documento inválido (solo cédula colombiana)');
    if (!c.nombre || !c.celular) throw new ApiError('Nombre y celular del cliente son obligatorios');
    if (db.clientes.some((x) => x.documento === c.documento)) throw new ApiError('Ya existe un cliente con ese documento');
    const nuevo = { id: nextId(db.clientes), nombre: c.nombre.trim(), documento: c.documento, celular: c.celular.trim(), correo: (c.correo || '').trim() || null };
    db.clientes.push(nuevo);
    idCliente = nuevo.id;
  }

  if (!veh) {
    const v = payload.vehiculo || {};
    if (placa.length !== 6) throw new ApiError('La placa debe tener 6 caracteres');
    if (!v.marca || !v.modelo || !v.color) throw new ApiError('Marca, modelo y color son obligatorios');
    veh = {
      id: nextId(db.vehiculos), placa, marca: v.marca.trim(), modelo: v.modelo.trim(),
      anio: v.anio ? Number(v.anio) : null, color: v.color.trim(), vin: v.vin || null,
      idCliente, // una sola escritura
    };
    db.vehiculos.push(veh);
  }

  const orden = {
    id: nextId(db.ordenes), idVehiculo: veh.id, idCliente, estado: ESTADO_ORDEN.ACTIVA,
    tipo: TIPO_ORDEN.NORMAL, idOrdenOrigen: null, motivoEstado: null, fechaEstado: null, fechaEntregaReal: null,
    ubicacionActual: UBICACION.FUERA_DE_TALLER, idEtapaActual: null, fechaCreacion: now(),
    fechaIngresoCotizar: null, fechaIngresoReparacion: null, diasEstimadoEntrega: null, fechaEntregaEstimada: null,
    idUsuarioCreador: usuario ? usuario.id : null, siniestro: null,
  };
  db.ordenes.push(orden);
  registrarMovimiento(orden, 'ORDEN_CREADA', `Orden creada por ${usuario ? usuario.nombre : '—'}`);
  persist();
  return vistaOrden(orden);
}

// ─────────────────────────── Observaciones y fotos ───────────────────────────

export async function getObservaciones(idOrden) {
  await delay();
  return db.observaciones
    .filter((o) => o.idOrden === Number(idOrden))
    .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
    .map((o) => ({
      ...clone(o),
      tipo: o.tipo || TIPO_OBSERVACION.ETAPA,
      autor: nombreUsuario(o.idUsuario),
      etapa: etiquetaObservacion(o),
    }));
}

// { idOrden, tipo, idEtapa (solo ETAPA), texto, notificar, archivos:[File] } · todo o nada, como el backend
export async function crearObservacion(
  { idOrden, tipo = TIPO_OBSERVACION.ETAPA, idEtapa, texto, notificar = false, archivos = [] },
  usuario
) {
  await delay(300);
  const orden = getOrdenRaw(idOrden);
  if (!texto || !texto.trim()) throw new ApiError('Escribe la nota de la observación');
  validarNotaFotos(texto, archivos);
  if (tipo === TIPO_OBSERVACION.AGENDA) throw new ApiError('Las observaciones de agenda las crea el sistema', 409);
  const entregada = !!orden.fechaEntregaReal;
  if (orden.estado === ESTADO_ORDEN.CANCELADA) throw new ApiError('Una orden cancelada no admite observaciones', 409);
  if (orden.estado === ESTADO_ORDEN.CERRADA && tipo !== TIPO_OBSERVACION.TALLER && tipo !== TIPO_OBSERVACION.ENTREGA) {
    throw new ApiError('Una orden cerrada solo admite observaciones de taller o de entrega', 409);
  }
  if (tipo === TIPO_OBSERVACION.TALLER) {
    if (idEtapa) throw new ApiError('Una observación de taller no lleva etapa', 409);
  } else if (tipo === TIPO_OBSERVACION.ETAPA) {
    const visitadas = db.historialEtapas.filter((h) => h.idOrden === orden.id).map((h) => h.idEtapa);
    if (!visitadas.includes(Number(idEtapa))) throw new ApiError('Solo se puede registrar en etapas ya visitadas', 409);
  } else if (tipo === TIPO_OBSERVACION.INGRESO_COTIZAR && !orden.fechaIngresoCotizar) {
    throw new ApiError('La orden aún no tiene ingreso a cotizar', 409);
  } else if (tipo === TIPO_OBSERVACION.INGRESO_TALLER && !orden.fechaIngresoReparacion) {
    throw new ApiError('La orden aún no tiene ingreso al taller', 409);
  } else if (tipo === TIPO_OBSERVACION.ENTREGA && !entregada) {
    throw new ApiError('La orden aún no ha sido entregada', 409);
  }
  const conUbicacion = tipo === TIPO_OBSERVACION.ETAPA && orden.estado === ESTADO_ORDEN.ACTIVA;
  const obs = {
    id: nextId(db.observaciones), idOrden: orden.id, idEtapa: tipo === TIPO_OBSERVACION.ETAPA ? Number(idEtapa) : null, tipo,
    idUsuario: usuario ? usuario.id : null, fecha: now(), texto: texto.trim(), visibleCliente: !!notificar,
    ubicacion: conUbicacion ? UBICACION.EN_TALLER : null,
    imagenes: await imagenesDesdeArchivos(archivos, `obs_${orden.id}`),
  };
  db.observaciones.push(obs);
  if (conUbicacion) orden.ubicacionActual = UBICACION.EN_TALLER;
  registrarMovimiento(orden, 'OBSERVACION', `Observación en ${etiquetaObservacion(obs)}: ${obs.texto.slice(0, 60)}`);
  persist();
  if (notificar) setTimeout(() => { notificarCliente(orden, obs.texto); persist(); }, 0);
  return { ...clone(obs), autor: nombreUsuario(obs.idUsuario), etapa: etiquetaObservacion(obs) };
}

// Vista consolidada de solo lectura: fotos de valoración + observaciones + inventario
export async function getFotosOrden(idOrden) {
  await delay();
  const id = Number(idOrden);
  const fotos = [];
  const val = db.valoraciones.find((v) => v.idOrden === id);
  if (val) val.imagenes.forEach((img) => fotos.push({ id: `val-${img.id}`, url: img.url, nombre: img.nombre, origen: 'Valoración', fecha: val.actualizadaAt }));
  db.observaciones
    .filter((o) => o.idOrden === id)
    .forEach((o) => o.imagenes.forEach((img) => fotos.push({ id: `obs-${o.id}-${img.id}`, url: img.url, nombre: img.nombre, origen: etiquetaObservacion(o), fecha: o.fecha })));
  fotos.push(...fotosInventarioDeOrden(id));
  return fotos;
}

// ─────────────────────────── Valoración ───────────────────────────

export async function getOrdenesPorFiltroValoracion(filtro) {
  await delay();
  return db.ordenes.map(vistaOrden).filter((o) => o.estadoValoracion === filtro);
}

export async function getConteoValoracion() {
  await delay();
  const vistas = db.ordenes.map(vistaOrden);
  return Object.values(FILTROS_VALORACION).reduce((acc, f) => ({ ...acc, [f]: vistas.filter((o) => o.estadoValoracion === f).length }), {});
}

export async function getValoracion(idOrden) {
  await delay();
  const v = db.valoraciones.find((x) => x.idOrden === Number(idOrden));
  return v ? { ...clone(v), usuario: nombreUsuario(v.idUsuario) } : null;
}

// data: { descripcion, detalles: [{pieza, accion, gravedad, cantidad, observacion}], archivos: [File], imagenesEliminar: [idImagen] }
// Como el backend: hoja + fotos nuevas + fotos a quitar en una sola llamada, todo o nada
// (se valida todo antes de escribir). imagenesEliminar solo aplica al editar.
export async function guardarValoracion(idOrden, data, usuario) {
  await delay(400);
  const orden = getOrdenRaw(idOrden);
  soloActivaSinEntregar(orden, 'valorar');
  const detalles = (data.detalles || []).filter((d) => d.pieza && d.pieza.trim());
  if (!detalles.length) throw new ApiError('No se puede guardar una valoración vacía: agrega al menos una pieza');
  if (detalles.some((d) => !accionLlevaGravedad(d.accion) && d.gravedad)) {
    throw new ApiError('Sustituir y D/M no llevan gravedad', 409);
  }
  const archivos = data.archivos || [];
  if (archivos.length > FOTOS_MAX_CANTIDAD) throw new ApiError(`Máximo ${FOTOS_MAX_CANTIDAD} fotos por envío`, 409);
  const norm = detalles.map((d, i) => ({
    id: i + 1, pieza: d.pieza.trim(), accion: d.accion,
    gravedad: accionLlevaGravedad(d.accion) ? d.gravedad || null : null,
    cantidad: d.cantidad ?? 1, observacion: d.observacion ?? null,
  }));
  let v = db.valoraciones.find((x) => x.idOrden === orden.id);
  const eliminar = new Set(v ? (data.imagenesEliminar || []).map(Number) : []);
  const conservadas = v ? v.imagenes.filter((img) => !eliminar.has(Number(img.id))) : [];
  const nuevas = await imagenesDesdeArchivos(archivos, `valoracion_${orden.id}`);
  // Ids únicos entre todas las valoraciones, como en el backend
  const idBase = Math.max(0, ...db.valoraciones.flatMap((x) => x.imagenes.map((img) => Number(img.id))));
  const imagenes = [...conservadas, ...nuevas.map((img, i) => ({ ...img, id: idBase + i + 1 }))];
  const ts = now();
  if (v) {
    // Editar no afecta el estado "cargada a CESVI"
    Object.assign(v, { descripcion: data.descripcion || '', detalles: norm, imagenes, actualizadaAt: ts });
    registrarMovimiento(orden, 'VALORACION', `Hoja de valoración actualizada · ${norm.length} piezas`);
  } else {
    v = {
      id: nextId(db.valoraciones), idOrden: orden.id, descripcion: data.descripcion || '', detalles: norm, imagenes,
      cargadaCesvi: false, cargadaCesviAt: null, idUsuario: usuario ? usuario.id : null, creadaAt: ts, actualizadaAt: ts,
    };
    db.valoraciones.push(v);
    if (!orden.fechaIngresoCotizar) {
      orden.fechaIngresoCotizar = ts; // se marca automáticamente
      completarCitaDeOrden(orden.id, 'INGRESO_COTIZAR', usuario);
    }
    registrarMovimiento(orden, 'VALORACION', `Valoración creada · ${norm.length} piezas, ${imagenes.length} fotos`);
  }
  persist();
  return { ...clone(v), usuario: nombreUsuario(v.idUsuario) };
}

// GET /valoracion/imagenes/{id}: la foto como Blob (en el backend exige token)
export async function getImagenValoracionBlob(idImagen) {
  await delay(60);
  const img = db.valoraciones.flatMap((v) => v.imagenes).find((x) => Number(x.id) === Number(idImagen));
  if (!img) throw new ApiError('La imagen no existe', 404);
  return dataUrlABlob(img.url);
}

export async function marcarCargadaCesvi(idOrden) {
  await delay();
  const orden = getOrdenRaw(idOrden);
  const v = db.valoraciones.find((x) => x.idOrden === orden.id);
  if (!v) throw new ApiError('La orden no tiene valoración');
  v.cargadaCesvi = true;
  v.cargadaCesviAt = now();
  registrarMovimiento(orden, 'CESVI', 'Valoración marcada como cargada a CESVI Colombia');
  persist();
  return { ...clone(v), usuario: nombreUsuario(v.idUsuario) };
}

// ─────────────────────────── Técnicos ───────────────────────────

const enCursoDe = (idTecnico) =>
  db.historialEtapas.filter((h) => h.idTecnico === idTecnico && h.fechaFin === null).length;

export async function getTecnicos({ incluirInactivos = false } = {}) {
  await delay();
  return db.tecnicos
    .filter((t) => incluirInactivos || t.activo)
    .map((t) => ({ ...clone(t), enCurso: enCursoDe(t.id) }));
}

export async function getTecnicosPorEspecialidad(especialidad) {
  await delay(80);
  return db.tecnicos
    .filter((t) => t.activo && t.especialidad === especialidad)
    .map((t) => ({ ...clone(t), enCurso: enCursoDe(t.id) }));
}

const validarTecnico = (t, idActual = null) => {
  if (!t.nombre || !t.nombre.trim()) throw new ApiError('El nombre es obligatorio');
  if (!/^\d{6,10}$/.test(t.documento || '')) throw new ApiError('Documento inválido');
  if (!t.celular || !t.celular.trim()) throw new ApiError('El celular es obligatorio');
  if (!t.especialidad) throw new ApiError('Selecciona la especialidad');
  if (db.tecnicos.some((x) => x.documento === t.documento && x.id !== idActual)) throw new ApiError('Ya existe un técnico con ese documento');
};

export async function crearTecnico(data) {
  await delay();
  validarTecnico(data);
  const t = { id: nextId(db.tecnicos), nombre: data.nombre.trim(), documento: data.documento, celular: data.celular.trim(), correo: null, especialidad: data.especialidad, activo: true };
  db.tecnicos.push(t);
  persist();
  return { ...clone(t), enCurso: 0 };
}

export async function actualizarTecnico(id, data) {
  await delay();
  const t = db.tecnicos.find((x) => x.id === Number(id));
  if (!t) throw new ApiError('Técnico no encontrado', 404);
  validarTecnico(data, t.id);
  Object.assign(t, { nombre: data.nombre.trim(), documento: data.documento, celular: data.celular.trim(), especialidad: data.especialidad });
  persist();
  return { ...clone(t), enCurso: enCursoDe(t.id) };
}

export async function setTecnicoActivo(id, activo) {
  await delay();
  const t = db.tecnicos.find((x) => x.id === Number(id));
  if (!t) throw new ApiError('Técnico no encontrado', 404);
  t.activo = !!activo;
  persist();
  return { ...clone(t), enCurso: enCursoDe(t.id) };
}

// ─────────────────────────── Usuarios ───────────────────────────

export async function getUsuarios() {
  await delay();
  return db.usuarios.map(usuarioPublico).map(clone);
}

const validarUsuario = (u, idActual = null, requierePassword = true) => {
  if (!u.nombre || !u.nombre.trim()) throw new ApiError('El nombre es obligatorio');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.correo || '')) throw new ApiError('Correo inválido');
  if (!ROLES_ASIGNABLES.includes(u.rol)) throw new ApiError('Rol no permitido');
  if (db.usuarios.some((x) => x.correo.toLowerCase() === u.correo.toLowerCase() && x.id !== idActual)) throw new ApiError('El correo ya está registrado');
  if (requierePassword && (!u.password || u.password.length < 6)) throw new ApiError('La contraseña debe tener al menos 6 caracteres');
  if (!requierePassword && u.password && u.password.length < 6) throw new ApiError('La contraseña debe tener al menos 6 caracteres');
};

export async function crearUsuario(data) {
  await delay();
  validarUsuario(data);
  const u = { id: nextId(db.usuarios), nombre: data.nombre.trim(), correo: data.correo.trim().toLowerCase(), rol: data.rol, activo: true, password: data.password, idTaller: 1, nombreTaller: 'Servimacromotor' };
  db.usuarios.push(u);
  persist();
  return usuarioPublico(clone(u));
}

// password opcional: vacío = no cambiar
export async function actualizarUsuario(id, data) {
  await delay();
  const u = db.usuarios.find((x) => x.id === Number(id));
  if (!u) throw new ApiError('Usuario no encontrado', 404);
  validarUsuario(data, u.id, false);
  Object.assign(u, { nombre: data.nombre.trim(), correo: data.correo.trim().toLowerCase(), rol: data.rol });
  if (data.password) u.password = data.password;
  persist();
  return usuarioPublico(clone(u));
}

export async function setUsuarioActivo(id, activo) {
  await delay();
  const u = db.usuarios.find((x) => x.id === Number(id));
  if (!u) throw new ApiError('Usuario no encontrado', 404);
  u.activo = !!activo;
  persist();
  return usuarioPublico(clone(u));
}
