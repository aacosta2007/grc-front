// Lógica pura de las agendas (semana, orden de citas, reglas de calendario). Sin React.
import { TIPOS_CITA, FRANJAS_CITA } from './constants';

const pad = (n) => String(n).padStart(2, '0');
export const DIAS_SEMANA = ['DOMINGO', 'LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'];
export const DIAS_LABEL = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const DOW_CORTO = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
const MESES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGO = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const aFecha = (iso) => {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const aISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hoyISO = () => aISO(new Date());
export const sumarDias = (iso, n) => {
  const d = aFecha(iso);
  d.setDate(d.getDate() + n);
  return aISO(d);
};
export const diaSemana = (iso) => aFecha(iso).getDay();
export const lunesDe = (iso) => sumarDias(iso, -((diaSemana(iso) + 6) % 7));
export const semanaDe = (iso) => {
  const desde = lunesDe(iso);
  return { desde, hasta: sumarDias(desde, 6) };
};
export const diasDeSemana = (lunes) => Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
export const diffDiasISO = (a, b) => Math.round((aFecha(b) - aFecha(a)) / 864e5);

// "7 – 13 dic 2026" / "28 dic – 3 ene 2027"
export function rangoTexto(lunes) {
  const a = aFecha(lunes);
  const b = aFecha(sumarDias(lunes, 6));
  if (a.getMonth() === b.getMonth()) return `${a.getDate()} – ${b.getDate()} ${MESES_CORTO[b.getMonth()]} ${b.getFullYear()}`;
  const anioA = a.getFullYear() !== b.getFullYear() ? ` ${a.getFullYear()}` : '';
  return `${a.getDate()} ${MESES_CORTO[a.getMonth()]}${anioA} – ${b.getDate()} ${MESES_CORTO[b.getMonth()]} ${b.getFullYear()}`;
}

// "15/12/2026"
export const fechaNumerica = (iso) => {
  const d = aFecha(iso);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};
// "lunes 15/12/2026"
export const fechaLarga = (iso) => `${DIAS_LABEL[diaSemana(iso)]} ${fechaNumerica(iso)}`;
// "Lunes 15 dic 2026"
export const fechaHumana = (iso) => {
  const d = aFecha(iso);
  const t = `${DIAS_LABEL[d.getDay()]} ${pad(d.getDate())} ${MESES_CORTO[d.getMonth()]} ${d.getFullYear()}`;
  return t[0].toUpperCase() + t.slice(1);
};
// "MAR 08 DIC"
export const fechaCortaDia = (iso) => {
  const d = aFecha(iso);
  return `${DOW_CORTO[d.getDay()]} ${pad(d.getDate())} ${MESES_CORTO[d.getMonth()].toUpperCase()}`;
};
export const diaDelMesTexto = (iso) => {
  const d = aFecha(iso);
  return `${DIAS_LABEL[d.getDay()]} ${d.getDate()} de ${MESES_LARGO[d.getMonth()]}`;
};

// ───────── Horas ─────────
// "09:30:00" → "09:30"; vacío → null
export const normalizarHora = (h) => (h ? String(h).slice(0, 5) : null);
export const minutosDe = (h) => {
  const [hh, mm] = String(h).split(':').map(Number);
  return hh * 60 + (mm || 0);
};
// "14:05" → "2:05 p. m."
export function horaLegible(h) {
  if (!h) return '';
  const [hh, mm] = h.split(':').map(Number);
  return `${hh % 12 || 12}:${pad(mm)} ${hh < 12 ? 'a. m.' : 'p. m.'}`;
}
// La franja que calcula el backend a partir de la hora
export const franjaDeHora = (h) => (minutosDe(h) < 720 ? 'MANANA' : 'TARDE');

// "09:30" · "Mañana" · "En el transcurso del día"
export function cuandoTexto(cita) {
  if (cita.hora) return cita.hora;
  const f = FRANJAS_CITA.find((x) => x.id === (cita.franja || 'DIA'));
  return f ? f.label : '';
}

// ───────── Orden y filtros ─────────
// Con hora (por hora), luego MAÑANA, TARDE y todo el día; a igualdad, por idCita.
const claveOrden = (c) => (c.hora ? `0${c.hora}` : { MANANA: '1', TARDE: '2' }[c.franja] || '3');
export const compararCitas = (a, b) => claveOrden(a).localeCompare(claveOrden(b)) || a.idCita - b.idCita;

// [{ clave: 'HORA'|'MANANA'|'TARDE'|'DIA', etiqueta, citas }] (el grupo con hora no lleva etiqueta)
export function agruparCitas(citas) {
  const grupos = [];
  [...citas].sort(compararCitas).forEach((c) => {
    const clave = c.hora ? 'HORA' : c.franja || 'DIA';
    let g = grupos.find((x) => x.clave === clave);
    if (!g) {
      const f = FRANJAS_CITA.find((x) => x.id === clave);
      g = { clave, etiqueta: f ? f.label.toUpperCase() : '', citas: [] };
      grupos.push(g);
    }
    g.citas.push(c);
  });
  return grupos;
}

// Estado que se muestra: VENCIDA tiene prioridad sobre PROGRAMADA
export const estadoVisible = (c) => (c.estado === 'PROGRAMADA' && c.vencida ? 'VENCIDA' : c.estado);

export function pasaFiltros(c, { tipo = 'TODOS', estado = 'TODOS', responsable = 'TODOS' } = {}) {
  if (tipo !== 'TODOS' && c.tipo !== tipo) return false;
  if (responsable !== 'TODOS' && String(c.idTecnico || 'NINGUNO') !== String(responsable)) return false;
  if (estado === 'TODOS') return true;
  return estadoVisible(c) === estado;
}

export function resumenSemana(citas) {
  return {
    total: citas.length,
    porTipo: Object.keys(TIPOS_CITA).map((k) => ({ tipo: k, n: citas.filter((c) => c.tipo === k).length })),
    vencidas: citas.filter((c) => estadoVisible(c) === 'VENCIDA').length,
  };
}

// "Carlos Gómez" → "Carlos G."
export function nombreCorto(nombre) {
  if (!nombre) return '';
  const p = nombre.trim().split(/\s+/);
  return p.length === 1 ? p[0] : `${p[0]} ${p[p.length - 1][0]}.`;
}

// ───────── Reglas de calendario (mismas que el backend, en el mismo orden) ─────────
const horarioDelDia = (horario, iso) => (horario || []).find((h) => h.dia === DIAS_SEMANA[diaSemana(iso)]) || null;
const pluralDia = (iso) => {
  const d = DIAS_LABEL[diaSemana(iso)];
  return d === 'sábado' || d === 'domingo' ? `${d}s` : d;
};

// calendario: { horario:[HorarioDiaDto], festivos:{ 'YYYY-MM-DD': nombre }, diasCerrados:[{fecha,motivo}] }
// → { habil, motivoNoHabil: 'DOMINGO'|'FESTIVO'|'DIA_CERRADO'|'SIN_ATENCION'|null, descripcion, horaApertura, horaCierre }
export function describirDia(iso, calendario) {
  const h = horarioDelDia(calendario.horario, iso);
  const atiende = !!(h && h.abierto && h.horaApertura && h.horaCierre);
  const horas = { horaApertura: atiende ? h.horaApertura : null, horaCierre: atiende ? h.horaCierre : null };
  if (diaSemana(iso) === 0) return { habil: false, motivoNoHabil: 'DOMINGO', descripcion: null, ...horas };
  const festivo = (calendario.festivos || {})[iso];
  if (festivo) return { habil: false, motivoNoHabil: 'FESTIVO', descripcion: festivo, ...horas };
  const cerrado = (calendario.diasCerrados || []).find((d) => d.fecha === iso);
  if (cerrado) return { habil: false, motivoNoHabil: 'DIA_CERRADO', descripcion: cerrado.motivo, ...horas };
  if (!atiende) return { habil: false, motivoNoHabil: 'SIN_ATENCION', descripcion: null, ...horas };
  return { habil: true, motivoNoHabil: null, descripcion: null, ...horas };
}

// Primer día hábil desde `desde` (inclusive), nunca antes de hoy. Sin horario cargado devuelve `desde`.
export function primerDiaHabil(desde, calendario, limite = 400) {
  const hoy = hoyISO();
  let f = desde && desde > hoy ? desde : hoy;
  if (!calendario.horario || calendario.horario.length === 0) return f;
  for (let i = 0; i < limite; i += 1) {
    if (describirDia(f, calendario).habil) return f;
    f = sumarDias(f, 1);
  }
  return desde || hoy;
}

// Texto del encabezado de un día no hábil
export function motivoDiaTexto(dia) {
  if (dia.habil) return '';
  if (dia.motivoNoHabil === 'DOMINGO') return 'Domingo';
  if (dia.motivoNoHabil === 'FESTIVO') return `Festivo · ${dia.descripcion || ''}`.trim();
  if (dia.motivoNoHabil === 'DIA_CERRADO') return `Cerrado · ${dia.descripcion || ''}`.trim();
  return 'Sin atención';
}

// Reglas 1 a 5: la fecha → { ok, mensaje }
export function evaluarFecha(iso, calendario, hoy = hoyISO()) {
  if (!iso) return { ok: false, mensaje: 'Elige la fecha' };
  if (iso < hoy) return { ok: false, mensaje: 'No se puede agendar en una fecha pasada' };
  const d = describirDia(iso, calendario);
  if (d.motivoNoHabil === 'DOMINGO') return { ok: false, mensaje: 'Los domingos no se agendan citas' };
  if (d.motivoNoHabil === 'FESTIVO') return { ok: false, mensaje: `El ${fechaNumerica(iso)} es festivo (${d.descripcion})` };
  if (d.motivoNoHabil === 'DIA_CERRADO') return { ok: false, mensaje: `El taller está cerrado el ${fechaNumerica(iso)}: ${d.descripcion}` };
  if (d.motivoNoHabil === 'SIN_ATENCION') return { ok: false, mensaje: `El taller no atiende los ${pluralDia(iso)}` };
  return { ok: true, mensaje: '' };
}

// Regla 6: la hora dentro del horario del día
export function evaluarHora(iso, hora, calendario) {
  const h = horarioDelDia(calendario.horario, iso);
  if (!hora || !h || !h.abierto) return { ok: true, mensaje: '' };
  const m = minutosDe(hora);
  if (m >= minutosDe(h.horaApertura) && m < minutosDe(h.horaCierre)) return { ok: true, mensaje: '' };
  return { ok: false, mensaje: `El ${DIAS_LABEL[diaSemana(iso)]} se atiende de ${h.horaApertura} a ${h.horaCierre}` };
}

// Regla 7: franjas que se pueden ofrecer ese día → ['MANANA','TARDE','DIA']
export function franjasDisponibles(iso, calendario) {
  const h = horarioDelDia(calendario.horario, iso);
  if (!h || !h.abierto) return ['MANANA', 'TARDE', 'DIA'];
  const lista = [];
  if (minutosDe(h.horaApertura) < 720) lista.push('MANANA');
  if (minutosDe(h.horaCierre) > 720) lista.push('TARDE');
  lista.push('DIA');
  return lista;
}

export function evaluarFranja(iso, franja, calendario) {
  if (!franja || franja === 'DIA') return { ok: true, mensaje: '' };
  if (franjasDisponibles(iso, calendario).includes(franja)) return { ok: true, mensaje: '' };
  return { ok: false, mensaje: `El ${DIAS_LABEL[diaSemana(iso)]} no hay atención en la ${franja === 'MANANA' ? 'mañana' : 'tarde'}` };
}

// Todo junto: { fecha, hora, franja } → { ok, mensaje } (el primero que falle)
export function evaluarAgendable({ fecha, hora, franja }, calendario, hoy = hoyISO()) {
  const f = evaluarFecha(fecha, calendario, hoy);
  if (!f.ok) return f;
  if (hora) return evaluarHora(fecha, hora, calendario);
  return evaluarFranja(fecha, franja, calendario);
}

// Horas (enteros) que se pueden elegir en el selector para ese día
export function horasDisponibles(iso, calendario) {
  const h = horarioDelDia(calendario.horario, iso);
  if (!h || !h.abierto) return Array.from({ length: 14 }, (_, i) => i + 6);
  const ini = Math.floor(minutosDe(h.horaApertura) / 60);
  const fin = Math.ceil(minutosDe(h.horaCierre) / 60) - 1;
  return Array.from({ length: Math.max(fin - ini + 1, 1) }, (_, i) => ini + i);
}

// El tipo de cita no se puede agendar si la orden ya tiene esa fecha (o le falta el requisito) → mensaje o ''
export function motivoTipoNoDisponible(orden, tipo) {
  if (!orden) return '';
  if (tipo === 'INGRESO_COTIZAR' && orden.fechaIngresoCotizar) return 'La orden ya tiene registrado el ingreso a valoración.';
  if (tipo === 'INGRESO_REPARACION' && orden.fechaIngresoReparacion) return 'La orden ya tiene registrado el ingreso a reparación.';
  if (tipo === 'ENTREGA') {
    if (orden.fechaEntregaReal) return 'La orden ya fue entregada.';
    if (orden.estado && orden.estado !== 'ACTIVA') return 'La orden ya no está activa.';
    if (!orden.fechaIngresoReparacion) return 'La entrega se agenda cuando la orden ya ingresó a reparación.';
  }
  return '';
}
