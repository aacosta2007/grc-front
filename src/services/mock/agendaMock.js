// Agendas simuladas: responde con la forma del contrato (CitaResponseDto, AgendaRangoResponseDto, …)
// y aplica sus reglas (calendario, una cita programada por orden y tipo, observaciones AGENDA).
import { db, persist, delay } from './db';
import { festivosColombia } from '../../utils/festivos';
import {
  aISO, hoyISO, sumarDias, describirDia, evaluarAgendable, fechaNumerica, fechaLarga, horaLegible,
  franjaDeHora, compararCitas, DIAS_SEMANA,
} from '../../utils/agenda';
import { ESTADO_ORDEN, TIPO_OBSERVACION, TIPOS_CITA, UBICACION } from '../../utils/constants';

class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const clone = (x) => JSON.parse(JSON.stringify(x));
const now = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${aISO(d)}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};
const siguiente = (arr, clave) => arr.reduce((m, x) => Math.max(m, x[clave]), 0) + 1;
const nombreUsuario = (id) => (db.usuarios.find((u) => u.id === id) || {}).nombre || '—';

const HORARIO_POR_DEFECTO = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'].map((dia) => ({
  dia,
  abierto: true,
  horaApertura: '07:00',
  horaCierre: dia === 'SABADO' ? '12:00' : '17:00',
}));

// [orden, tipo, desfase de días respecto de hoy, hora o franja, estado, técnico, nota]
const SEMILLA = [
  [2462, 'ENTREGA', -1, 'TARDE', 'PROGRAMADA', 'ASESOR', 'Cliente pide lavado antes de entregar.'],
  [2466, 'ENTREGA', 0, '10:00', 'PROGRAMADA', 'ASESOR', null],
  [2470, 'ENTREGA', 0, 'MANANA', 'PROGRAMADA', null, null],
  [2475, 'ENTREGA', 0, '15:00', 'PROGRAMADA', 'ASESOR', null],
  [2492, 'INGRESO_COTIZAR', 0, '08:30', 'PROGRAMADA', 'VALORADOR', 'Viene con el perito de la aseguradora.'],
  [2493, 'INGRESO_REPARACION', 1, '09:00', 'PROGRAMADA', 'ASESOR', null],
  [2492, 'INGRESO_REPARACION', 2, 'MANANA', 'PROGRAMADA', null, null],
  [2483, 'ENTREGA', 2, 'DIA', 'PROGRAMADA', 'ASESOR', null],
  [2487, 'ENTREGA', 3, '11:30', 'PROGRAMADA', null, null],
  [2479, 'ENTREGA', 3, 'TARDE', 'CANCELADA', 'ASESOR', 'El cliente la canceló'],
  [2491, 'INGRESO_COTIZAR', -1, '09:00', 'CUMPLIDA', 'VALORADOR', null],
  [2489, 'INGRESO_REPARACION', -1, '14:00', 'CUMPLIDA', 'ASESOR', null],
  [2485, 'INGRESO_COTIZAR', -2, 'DIA', 'NO_ASISTIO', null, null],
  [2481, 'INGRESO_COTIZAR', -11, '10:00', 'CUMPLIDA', 'VALORADOR', null],
];

function construirSemilla() {
  const tec = {
    ASESOR: (db.tecnicos.find((t) => t.especialidad === 'ASESOR_SERVICIO') || {}).id || null,
    VALORADOR: (db.tecnicos.find((t) => t.especialidad === 'VALORADOR_DANOS') || {}).id || null,
  };
  const hoy = hoyISO();
  return SEMILLA.map(([idOrden, tipo, dias, cuando, estado, quien, nota], i) => {
    const hora = /:/.test(cuando) ? cuando : null;
    const franja = hora ? franjaDeHora(hora) : cuando === 'DIA' ? null : cuando;
    const cerrada = estado !== 'PROGRAMADA';
    const fecha = sumarDias(hoy, dias);
    return {
      idCita: i + 1, idOrden, tipo, estado, fecha, hora, franja,
      nota: estado === 'CANCELADA' ? null : nota,
      idTecnico: quien ? tec[quien] : null,
      idUsuarioCreador: 2,
      motivoCancelacion: estado === 'CANCELADA' ? nota : null,
      idUsuarioCierre: cerrada ? 2 : null,
      cerradaAt: cerrada ? `${fecha}T10:00:00` : null,
      createAt: `${sumarDias(hoy, dias - 3)}T09:00:00`,
      updateAt: null,
    };
  });
}

// El estado vive en db (localStorage); las colecciones se crean la primera vez que se usan
function asegurar() {
  if (!db.horarioAgenda) db.horarioAgenda = clone(HORARIO_POR_DEFECTO);
  if (!db.diasCerrados) db.diasCerrados = [];
  if (!db.citas) db.citas = construirSemilla();
}

const festivosDe = (anio) => festivosColombia(anio);
const calendario = (fechas = []) => {
  const festivos = {};
  const anios = new Set([new Date().getFullYear(), ...fechas.map((f) => Number(f.slice(0, 4)))]);
  anios.forEach((a) => festivosDe(a).forEach((f) => { festivos[f.fecha] = f.nombre; }));
  return { horario: db.horarioAgenda, festivos, diasCerrados: db.diasCerrados };
};

// ───────── DTO ─────────
function aDto(c) {
  const orden = db.ordenes.find((o) => o.id === c.idOrden) || {};
  const veh = db.vehiculos.find((v) => v.id === orden.idVehiculo) || {};
  const cli = db.clientes.find((x) => x.id === orden.idCliente) || {};
  const tec = db.tecnicos.find((t) => t.id === c.idTecnico);
  return {
    idCita: c.idCita, idOrden: c.idOrden, tipo: c.tipo, estado: c.estado, fecha: c.fecha, hora: c.hora, franja: c.franja,
    nota: c.nota, vencida: c.estado === 'PROGRAMADA' && c.fecha < hoyISO(),
    placa: veh.placa, marca: veh.marca, modelo: veh.modelo,
    nombreCliente: cli.nombre, celularCliente: cli.celular, documentoCliente: cli.documento,
    idTecnico: c.idTecnico, nombreTecnico: tec ? tec.nombre : null,
    usuarioCreador: nombreUsuario(c.idUsuarioCreador), motivoCancelacion: c.motivoCancelacion,
    usuarioCierre: c.idUsuarioCierre ? nombreUsuario(c.idUsuarioCierre) : null,
    cerradaAt: c.cerradaAt, createAt: c.createAt, updateAt: c.updateAt,
  };
}

const buscarRaw = (id) => {
  const c = db.citas.find((x) => x.idCita === Number(id));
  if (!c) throw new ApiError('La cita no existe', 404);
  return c;
};
const soloProgramada = (c) => {
  if (c.estado !== 'PROGRAMADA') throw new ApiError('Solo se puede modificar una cita programada', 409);
};

// ───────── Observaciones AGENDA ─────────
const cuando = (c) => (c.hora ? `a las ${horaLegible(c.hora)}` : c.franja === 'MANANA' ? 'en la mañana' : c.franja === 'TARDE' ? 'en la tarde' : 'en el transcurso del día');

function observar(orden, tipoCita, texto, usuario) {
  db.observaciones.push({
    id: siguiente(db.observaciones, 'id'), idOrden: orden.id, idEtapa: null, tipo: TIPO_OBSERVACION.AGENDA, tipoCita,
    idUsuario: usuario ? usuario.id : null, fecha: new Date().toISOString(), texto, visibleCliente: false,
    ubicacion: orden.ubicacionActual || UBICACION.FUERA_DE_TALLER, imagenes: [],
  });
}
const ordenRaw = (id) => {
  const o = db.ordenes.find((x) => x.id === Number(id));
  if (!o) throw new ApiError('Orden no encontrada', 404);
  return o;
};

function validarResponsable(tipo, idTecnico) {
  if (idTecnico == null || idTecnico === '') return null;
  const t = db.tecnicos.find((x) => x.id === Number(idTecnico));
  if (!t || !t.activo) throw new ApiError('El responsable debe ser un técnico activo', 409);
  if (t.especialidad !== TIPOS_CITA[tipo].especialidad) throw new ApiError('El técnico no tiene la especialidad que pide este tipo de cita', 409);
  return t.id;
}

function validarCalendario({ fecha, hora, franja }) {
  if (hora && !/^\d{2}:\d{2}$/.test(hora)) throw new ApiError('La hora debe tener formato HH:mm');
  const r = evaluarAgendable({ fecha, hora, franja }, calendario([fecha]));
  if (!r.ok) throw new ApiError(r.mensaje, 409);
}

const horaYFranja = ({ hora, franja }) => {
  const h = hora || null;
  return { hora: h, franja: h ? franjaDeHora(h) : franja === 'MANANA' || franja === 'TARDE' ? franja : null };
};

// ───────── Citas ─────────
export async function agendarCita(data, usuario) {
  await delay();
  asegurar();
  const orden = ordenRaw(data.idOrden);
  if (orden.estado !== ESTADO_ORDEN.ACTIVA || orden.fechaEntregaReal) throw new ApiError('La orden debe estar activa y sin entregar', 409);
  const lleno = { INGRESO_COTIZAR: orden.fechaIngresoCotizar, INGRESO_REPARACION: orden.fechaIngresoReparacion };
  if (lleno[data.tipo]) throw new ApiError('La orden ya tiene registrada la fecha de ese tipo de cita', 409);
  if (data.tipo === 'ENTREGA' && !orden.fechaIngresoReparacion) throw new ApiError('La entrega exige que la orden ya haya ingresado a reparación', 409);
  if (db.citas.some((c) => c.idOrden === orden.id && c.tipo === data.tipo && c.estado === 'PROGRAMADA')) {
    throw new ApiError('La orden ya tiene una cita programada de ese tipo', 409);
  }
  validarCalendario(data);
  const idTecnico = validarResponsable(data.tipo, data.idTecnico);
  const c = {
    idCita: siguiente(db.citas, 'idCita'), idOrden: orden.id, tipo: data.tipo, estado: 'PROGRAMADA', fecha: data.fecha,
    ...horaYFranja(data), nota: data.nota && data.nota.trim() ? data.nota.trim() : null, idTecnico,
    idUsuarioCreador: usuario ? usuario.id : null, motivoCancelacion: null, idUsuarioCierre: null, cerradaAt: null,
    createAt: now(), updateAt: null,
  };
  db.citas.push(c);
  const tec = idTecnico ? `, a cargo de ${db.tecnicos.find((t) => t.id === idTecnico).nombre}` : '';
  observar(orden, c.tipo, `Se agenda cita de ${TIPOS_CITA[c.tipo].obs} para el ${fechaLarga(c.fecha)} ${cuando(c)}${tec}`, usuario);
  persist();
  return aDto(c);
}

export async function getAgenda({ desde, hasta, idTecnico, tipo, estado } = {}) {
  await delay();
  asegurar();
  if (!desde || !hasta) throw new ApiError('Indica desde y hasta');
  if (desde > hasta) throw new ApiError('desde no puede ser posterior a hasta', 409);
  const dias = [];
  for (let f = desde; f <= hasta && dias.length < 62; f = sumarDias(f, 1)) dias.push(f);
  const cal = calendario([desde, hasta]);
  return {
    desde, hasta,
    dias: dias.map((fecha) => ({
      fecha,
      diaSemana: DIAS_SEMANA[new Date(`${fecha}T00:00:00`).getDay()],
      ...describirDia(fecha, cal),
      citas: db.citas
        .filter((c) => c.fecha === fecha)
        .map(aDto)
        .filter((c) => (!idTecnico || c.idTecnico === Number(idTecnico)) && (!tipo || c.tipo === tipo) && (!estado || c.estado === estado))
        .sort(compararCitas),
    })),
  };
}

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export async function buscarCitas(q) {
  await delay(120);
  asegurar();
  const t = norm(q).trim();
  if (t.length < 2) throw new ApiError('Escribe al menos 2 caracteres');
  const placa = t.replace(/[^a-z0-9]/g, '');
  return db.citas
    .map(aDto)
    .filter((c) => (placa && norm(c.placa).includes(placa)) || norm(c.nombreCliente).includes(t) || String(c.documentoCliente || '').includes(t))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.idCita - a.idCita)
    .slice(0, 50);
}

export async function getCita(id) {
  await delay(60);
  asegurar();
  return aDto(buscarRaw(id));
}

export async function getCitasOrden(idOrden) {
  await delay(100);
  asegurar();
  ordenRaw(idOrden);
  return db.citas
    .filter((c) => c.idOrden === Number(idOrden))
    .map(aDto)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.idCita - a.idCita);
}

export async function reprogramarCita(id, data, usuario) {
  await delay();
  asegurar();
  const c = buscarRaw(id);
  soloProgramada(c);
  validarCalendario(data);
  const idTecnico = validarResponsable(c.tipo, data.idTecnico);
  const antes = { ...c };
  Object.assign(c, { fecha: data.fecha, ...horaYFranja(data), nota: data.nota && data.nota.trim() ? data.nota.trim() : null, idTecnico, updateAt: now() });
  const orden = ordenRaw(c.idOrden);
  const tipo = TIPOS_CITA[c.tipo].obs;
  observar(orden, c.tipo, `Cita de ${tipo} reagendada del ${fechaNumerica(antes.fecha)} ${cuando(antes)} al ${fechaNumerica(c.fecha)} ${cuando(c)}`, usuario);
  if (antes.idTecnico !== c.idTecnico) observar(orden, c.tipo, textoResponsable(c), usuario);
  persist();
  return aDto(c);
}

function textoResponsable(c) {
  const t = db.tecnicos.find((x) => x.id === c.idTecnico);
  const tipo = TIPOS_CITA[c.tipo].obs;
  return t
    ? `Se asigna a ${t.nombre} la cita de ${tipo} del ${fechaNumerica(c.fecha)}`
    : `Se quita el responsable de la cita de ${tipo} del ${fechaNumerica(c.fecha)}`;
}

export async function asignarResponsable(id, idTecnico, usuario) {
  await delay();
  asegurar();
  const c = buscarRaw(id);
  soloProgramada(c);
  c.idTecnico = validarResponsable(c.tipo, idTecnico);
  c.updateAt = now();
  observar(ordenRaw(c.idOrden), c.tipo, textoResponsable(c), usuario);
  persist();
  return aDto(c);
}

export async function cancelarCita(id, motivo, usuario) {
  await delay();
  asegurar();
  const c = buscarRaw(id);
  soloProgramada(c);
  if (!motivo || !motivo.trim()) throw new ApiError('El motivo es obligatorio');
  if (motivo.length > 300) throw new ApiError('El motivo admite máximo 300 caracteres');
  Object.assign(c, { estado: 'CANCELADA', motivoCancelacion: motivo.trim(), idUsuarioCierre: usuario ? usuario.id : null, cerradaAt: now(), updateAt: now() });
  observar(ordenRaw(c.idOrden), c.tipo, `Se cancela la cita de ${TIPOS_CITA[c.tipo].obs} del ${fechaNumerica(c.fecha)}. Motivo: ${c.motivoCancelacion}`, usuario);
  persist();
  return aDto(c);
}

export async function marcarNoAsistio(id, usuario) {
  await delay();
  asegurar();
  const c = buscarRaw(id);
  soloProgramada(c);
  if (c.fecha > hoyISO()) throw new ApiError('«No asistió» solo se puede marcar desde el día de la cita', 409);
  Object.assign(c, { estado: 'NO_ASISTIO', idUsuarioCierre: usuario ? usuario.id : null, cerradaAt: now(), updateAt: now() });
  observar(ordenRaw(c.idOrden), c.tipo, `El cliente no asistió a la cita de ${TIPOS_CITA[c.tipo].obs} del ${fechaNumerica(c.fecha)}`, usuario);
  persist();
  return aDto(c);
}

// Validaciones previas a cumplir (la escritura en la orden la hace mockApi y luego completarCitaDeOrden)
export async function validarCumplir(id, fecha) {
  asegurar();
  const c = buscarRaw(id);
  soloProgramada(c);
  if (fecha && c.tipo !== 'ENTREGA' && fecha > hoyISO()) throw new ApiError('La fecha no puede ser futura', 409);
  return aDto(c);
}

// Sincronización con la orden: al marcar la fecha en la orden, la cita programada de ese tipo queda cumplida
export function completarCitaDeOrden(idOrden, tipo, usuario) {
  asegurar();
  const c = db.citas.find((x) => x.idOrden === Number(idOrden) && x.tipo === tipo && x.estado === 'PROGRAMADA');
  if (!c) return;
  Object.assign(c, { estado: 'CUMPLIDA', idUsuarioCierre: usuario ? usuario.id : null, cerradaAt: now(), updateAt: now() });
  observar(ordenRaw(idOrden), tipo, `Cita de ${TIPOS_CITA[tipo].obs} del ${fechaNumerica(c.fecha)} cumplida`, usuario);
}

// Al cancelar o cerrar la orden sin entrega, sus citas programadas se cancelan en la misma operación
export function cancelarCitasProgramadasDeOrden(idOrden, motivo, usuario) {
  asegurar();
  const programadas = db.citas.filter((x) => x.idOrden === Number(idOrden) && x.estado === 'PROGRAMADA');
  programadas.forEach((c) => {
    Object.assign(c, { estado: 'CANCELADA', motivoCancelacion: motivo, idUsuarioCierre: usuario ? usuario.id : null, cerradaAt: now(), updateAt: now() });
    observar(ordenRaw(idOrden), c.tipo, `Se cancela la cita de ${TIPOS_CITA[c.tipo].obs} del ${fechaNumerica(c.fecha)}. Motivo: ${motivo}`, usuario);
  });
  return programadas.length;
}

// ───────── Horario, días cerrados y festivos ─────────
export async function getHorario() {
  await delay(100);
  asegurar();
  return clone(db.horarioAgenda);
}

export async function guardarHorario(dias) {
  await delay();
  asegurar();
  if (!Array.isArray(dias) || dias.length !== 6 || new Set(dias.map((d) => d.dia)).size !== 6) throw new ApiError('Envía los 6 días, de lunes a sábado');
  dias.forEach((d) => {
    if (d.abierto && (!d.horaApertura || !d.horaCierre)) throw new ApiError('Si el día atiende, indica apertura y cierre');
    if (d.abierto && d.horaApertura >= d.horaCierre) throw new ApiError('La apertura debe ser anterior al cierre');
  });
  db.horarioAgenda = dias.map((d) => ({
    dia: d.dia, abierto: !!d.abierto, horaApertura: d.abierto ? d.horaApertura : null, horaCierre: d.abierto ? d.horaCierre : null,
  }));
  persist();
  return clone(db.horarioAgenda);
}

export async function getDiasCerrados({ desde, hasta } = {}) {
  await delay(100);
  asegurar();
  const ini = desde || hoyISO();
  return db.diasCerrados
    .filter((d) => d.fecha >= ini && (!hasta || d.fecha <= hasta))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((d) => ({ idDiaCerrado: d.idDiaCerrado, fecha: d.fecha, motivo: d.motivo, usuario: nombreUsuario(d.idUsuario), createAt: d.createAt }));
}

export async function crearDiaCerrado({ fecha, motivo }, usuario) {
  await delay();
  asegurar();
  if (!fecha) throw new ApiError('Elige la fecha');
  if (!motivo || !motivo.trim()) throw new ApiError('El motivo es obligatorio');
  if (motivo.length > 200) throw new ApiError('El motivo admite máximo 200 caracteres');
  if (fecha < hoyISO()) throw new ApiError('La fecha debe ser hoy o futura');
  if (db.diasCerrados.some((d) => d.fecha === fecha)) throw new ApiError('Ese día ya está cerrado', 409);
  const n = db.citas.filter((c) => c.fecha === fecha && c.estado === 'PROGRAMADA').length;
  if (n > 0) throw new ApiError(`El ${fechaNumerica(fecha)} tiene ${n} ${n === 1 ? 'cita programada' : 'citas programadas'}; reagéndelas o cancélelas primero`, 409);
  const d = { idDiaCerrado: siguiente(db.diasCerrados, 'idDiaCerrado'), fecha, motivo: motivo.trim(), idUsuario: usuario ? usuario.id : null, createAt: now() };
  db.diasCerrados.push(d);
  persist();
  return { idDiaCerrado: d.idDiaCerrado, fecha, motivo: d.motivo, usuario: nombreUsuario(d.idUsuario), createAt: d.createAt };
}

export async function eliminarDiaCerrado(id) {
  await delay();
  asegurar();
  const i = db.diasCerrados.findIndex((d) => d.idDiaCerrado === Number(id));
  if (i < 0) throw new ApiError('El día cerrado no existe', 404);
  db.diasCerrados.splice(i, 1);
  persist();
}

export async function getFestivos(anio) {
  await delay(60);
  return festivosDe(Number(anio));
}
