import http, { USE_MOCK } from './httpClient';
import * as mock from './mock/mockApi';

// El backend devuelve { idTaller, nombre, rif, correo, telefono, logoUrl, activo }.
// El front usa { id, nombre, rif, correo, telefono, activo }.
const desdeBackend = (t) => ({
  id: t.idTaller,
  nombre: t.nombre,
  rif: t.rif,
  correo: t.correo,
  telefono: t.telefono,
  activo: t.activo,
});

const usuarioDesdeBackend = (u) => ({
  id: u.idUsuario,
  nombre: u.nombre,
  correo: u.email,
  rol: u.rol,
  activo: u.activo,
  idTaller: u.idTaller ?? null,
  nombreTaller: u.nombreTaller ?? null,
});

const bodyTaller = (d) => ({
  nombre: d.nombre,
  rif: d.rif || null,
  correo: d.correo || null,
  telefono: d.telefono || null,
});

export async function getTalleres() {
  const data = USE_MOCK ? await mock.getTalleres() : await http.get('/taller');
  return data.map(desdeBackend);
}

// Consolidado global (solo superadmin): totales + una fila por taller.
export async function getDashboard() {
  return USE_MOCK ? mock.getDashboard() : http.get('/super/dashboard');
}

export async function getTaller(id) {
  return USE_MOCK ? desdeBackend(await mock.getTaller(id)) : desdeBackend(await http.get(`/taller/${id}`));
}

export async function crearTaller(data) {
  return USE_MOCK
    ? desdeBackend(await mock.crearTaller(data))
    : desdeBackend(await http.post('/taller', bodyTaller(data)));
}

export async function actualizarTaller(id, data) {
  return USE_MOCK
    ? desdeBackend(await mock.actualizarTaller(id, data))
    : desdeBackend(await http.put(`/taller/${id}`, bodyTaller(data)));
}

export async function suspenderTaller(id) {
  return USE_MOCK
    ? desdeBackend(await mock.suspenderTaller(id))
    : desdeBackend(await http.patch(`/taller/${id}/suspender`));
}

export async function reactivarTaller(id) {
  return USE_MOCK
    ? desdeBackend(await mock.reactivarTaller(id))
    : desdeBackend(await http.patch(`/taller/${id}/reactivar`));
}

export async function getUsuariosDeTaller(id) {
  const data = USE_MOCK
    ? await mock.getUsuariosDeTaller(id)
    : await http.get(`/taller/${id}/usuarios`);
  return data.map(usuarioDesdeBackend);
}

export async function crearUsuarioEnTaller(id, data) {
  const body = {
    nombre: data.nombre,
    email: data.correo,
    rol: data.rol,
    password: data.password,
  };
  const creado = USE_MOCK
    ? await mock.crearUsuarioEnTaller(id, data)
    : await http.post(`/taller/${id}/usuarios`, body);
  return usuarioDesdeBackend(creado);
}
