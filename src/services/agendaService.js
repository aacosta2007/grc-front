import http, { USE_MOCK } from './httpClient';
import * as mock from './mock/agendaMock';
import * as mockApi from './mock/mockApi';
import { getSessionUser } from './session';
import { aFormData } from './multipart';
import { normalizarHora } from '../utils/agenda';

// Agendas (citas de valoración, ingreso a reparación y entrega). Contrato: contrato-agenda.md.
// Las rutas devuelven CitaResponseDto tal cual; aquí solo se normalizan las horas a "HH:mm".
//   GET    /agenda?desde&hasta&idTecnico&tipo&estado   GET /agenda/buscar?q=   GET /agenda/{id}
//   GET    /orden/{id}/citas                           POST /agenda
//   PUT    /agenda/{id}/reprogramar                    PATCH /agenda/{id}/responsable|cancelar|no-asistio|cumplir
//   GET|PUT /agenda/horario   GET|POST /agenda/dias-cerrados   DELETE /agenda/dias-cerrados/{id}   GET /agenda/festivos?anio=

export const citaDesdeBackend = (c) => ({
  ...c,
  hora: normalizarHora(c.hora),
  franja: c.franja || null,
  nota: c.nota || null,
  vencida: !!c.vencida,
  idTecnico: c.idTecnico ?? null,
  nombreTecnico: c.nombreTecnico || null,
});

const horarioDesdeBackend = (h) => ({
  dia: h.dia,
  abierto: !!h.abierto,
  horaApertura: normalizarHora(h.horaApertura),
  horaCierre: normalizarHora(h.horaCierre),
});

// { desde, hasta, dias: [{ fecha, diaSemana, habil, motivoNoHabil, descripcion, horaApertura, horaCierre, citas }] }
export async function getAgenda({ desde, hasta, idTecnico, tipo, estado }) {
  const r = USE_MOCK
    ? await mock.getAgenda({ desde, hasta, idTecnico, tipo, estado })
    : await http.get('/agenda', { params: { desde, hasta, idTecnico, tipo, estado } });
  return {
    ...r,
    dias: r.dias.map((d) => ({
      ...d,
      horaApertura: normalizarHora(d.horaApertura),
      horaCierre: normalizarHora(d.horaCierre),
      citas: (d.citas || []).map(citaDesdeBackend),
    })),
  };
}

export const buscarCitas = async (q) =>
  (USE_MOCK ? await mock.buscarCitas(q) : await http.get('/agenda/buscar', { params: { q } })).map(citaDesdeBackend);

export const getCita = async (idCita) =>
  citaDesdeBackend(USE_MOCK ? await mock.getCita(idCita) : await http.get(`/agenda/${idCita}`));

export const getCitasOrden = async (idOrden) =>
  (USE_MOCK ? await mock.getCitasOrden(idOrden) : await http.get(`/orden/${idOrden}/citas`)).map(citaDesdeBackend);

// { idOrden, tipo, fecha, hora?, franja?, nota?, idTecnico? } · hora "HH:mm"; sin hora ni franja = todo el día
const cuerpoCita = ({ hora, franja, nota, idTecnico }) => ({
  hora: hora || null,
  franja: hora ? null : franja === 'MANANA' || franja === 'TARDE' ? franja : null,
  nota: nota && nota.trim() ? nota.trim() : null,
  idTecnico: idTecnico || null,
});

export const agendarCita = async (data) => {
  const body = { idOrden: data.idOrden, tipo: data.tipo, fecha: data.fecha, ...cuerpoCita(data) };
  return citaDesdeBackend(USE_MOCK ? await mock.agendarCita(body, getSessionUser()) : await http.post('/agenda', body));
};

// { fecha, hora?, franja?, nota?, idTecnico? }
export const reprogramarCita = async (idCita, data) => {
  const body = { fecha: data.fecha, ...cuerpoCita(data) };
  return citaDesdeBackend(
    USE_MOCK ? await mock.reprogramarCita(idCita, body, getSessionUser()) : await http.put(`/agenda/${idCita}/reprogramar`, body)
  );
};

export const asignarResponsable = async (idCita, idTecnico) =>
  citaDesdeBackend(
    USE_MOCK
      ? await mock.asignarResponsable(idCita, idTecnico || null, getSessionUser())
      : await http.patch(`/agenda/${idCita}/responsable`, { idTecnico: idTecnico || null })
  );

export const cancelarCita = async (idCita, motivo) =>
  citaDesdeBackend(
    USE_MOCK
      ? await mock.cancelarCita(idCita, motivo, getSessionUser())
      : await http.patch(`/agenda/${idCita}/cancelar`, { motivo })
  );

export const marcarNoAsistio = async (idCita) =>
  citaDesdeBackend(USE_MOCK ? await mock.marcarNoAsistio(idCita, getSessionUser()) : await http.patch(`/agenda/${idCita}/no-asistio`));

// Equivale a marcar la fecha en la orden (con la misma nota y fotos).
// { fecha?, nota?, visibleCliente?, archivos?:[File] } · JSON sin fotos; multipart (datos + archivos) con fotos
async function cumplirEnMock(idCita, { fecha, nota, visibleCliente, archivos }) {
  const cita = await mock.validarCumplir(idCita, fecha);
  const usuario = getSessionUser();
  const opciones = { nota: nota || '', notificar: !!visibleCliente, archivos: archivos || [] };
  if (cita.tipo === 'INGRESO_COTIZAR') await mockApi.marcarIngresoCotizar(cita.idOrden, opciones, usuario);
  else if (cita.tipo === 'INGRESO_REPARACION') await mockApi.marcarIngresoReparacion(cita.idOrden, opciones, usuario);
  else await mockApi.cambiarEtapa({ idOrden: cita.idOrden, idEtapa: 10, idTecnico: null, ...opciones }, usuario);
  return mock.getCita(idCita);
}

export async function cumplirCita(idCita, { fecha, nota, visibleCliente = false, archivos = [] } = {}) {
  if (USE_MOCK) return citaDesdeBackend(await cumplirEnMock(idCita, { fecha, nota, visibleCliente, archivos }));
  const datos = { fecha: fecha || null, nota: nota && nota.trim() ? nota.trim() : null, visibleCliente: !!visibleCliente };
  const cuerpo = archivos.length ? aFormData(datos, archivos) : datos;
  return citaDesdeBackend(await http.patch(`/agenda/${idCita}/cumplir`, cuerpo));
}

// ───────── Horario, días cerrados y festivos ─────────
// [{ dia: 'LUNES'…'SABADO', abierto, horaApertura, horaCierre }]
export const getHorario = async () =>
  (USE_MOCK ? await mock.getHorario() : await http.get('/agenda/horario')).map(horarioDesdeBackend);

export const guardarHorario = async (dias) => {
  const body = dias.map((d) => ({
    dia: d.dia,
    abierto: !!d.abierto,
    horaApertura: d.abierto ? d.horaApertura : null,
    horaCierre: d.abierto ? d.horaCierre : null,
  }));
  return (USE_MOCK ? await mock.guardarHorario(body) : await http.put('/agenda/horario', body)).map(horarioDesdeBackend);
};

// [{ idDiaCerrado, fecha, motivo, usuario, createAt }] · sin filtros: desde hoy en adelante
export const getDiasCerrados = ({ desde, hasta } = {}) =>
  USE_MOCK ? mock.getDiasCerrados({ desde, hasta }) : http.get('/agenda/dias-cerrados', { params: { desde, hasta } });

export const crearDiaCerrado = ({ fecha, motivo }) =>
  USE_MOCK
    ? mock.crearDiaCerrado({ fecha, motivo: motivo.trim() }, getSessionUser())
    : http.post('/agenda/dias-cerrados', { fecha, motivo: motivo.trim() });

export const eliminarDiaCerrado = (id) => (USE_MOCK ? mock.eliminarDiaCerrado(id) : http.delete(`/agenda/dias-cerrados/${id}`));

// [{ fecha, nombre }]
export const getFestivos = (anio) => (USE_MOCK ? mock.getFestivos(anio) : http.get('/agenda/festivos', { params: { anio } }));
