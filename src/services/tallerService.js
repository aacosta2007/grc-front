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

export async function getTalleres() {
  const data = USE_MOCK ? await mock.getTalleres() : await http.get('/taller');
  return data.map(desdeBackend);
}

// Consolidado global (solo superadmin): totales + una fila por taller.
export async function getDashboard() {
  return USE_MOCK ? mock.getDashboard() : http.get('/super/dashboard');
}
