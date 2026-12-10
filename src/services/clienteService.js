import http, { USE_MOCK } from './httpClient';
import * as mock from './mock/mockApi';

// PUT /cliente/{id} · edita nombre, celular y correo de la persona (el documento no se cambia aquí).
// Aplica a todas sus órdenes, también a las cerradas. → { id, nombre, documento, celular, correo, activo }
export const actualizarCliente = async (idCliente, { nombre, celular, correo }) => {
  if (USE_MOCK) return mock.actualizarCliente(idCliente, { nombre, celular, correo });
  const c = await http.put(`/cliente/${idCliente}`, {
    nombreCompleto: String(nombre || '').trim(),
    celular: String(celular || '').trim(),
    correo: String(correo || '').trim() || null,
  });
  return {
    id: c.idPersona,
    nombre: c.nombreCompleto,
    documento: c.documento,
    celular: c.celular,
    correo: c.correo,
    activo: c.activo !== false,
  };
};

// POST /cliente · alta de un cliente (cambiar quién trae el vehículo con un documento nuevo). → { id, … }
export const crearCliente = async ({ documento, nombre, celular, correo }) => {
  if (USE_MOCK) return mock.crearCliente({ documento, nombre, celular, correo });
  const c = await http.post('/cliente', {
    documento,
    nombreCompleto: String(nombre || '').trim(),
    celular: String(celular || '').trim(),
    correo: String(correo || '').trim() || null,
  });
  return {
    id: c.idPersona,
    nombre: c.nombreCompleto,
    documento: c.documento,
    celular: c.celular,
    correo: c.correo,
    activo: c.activo !== false,
  };
};
