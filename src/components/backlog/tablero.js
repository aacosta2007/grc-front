// Columnas del tablero y regla de bloqueo, compartidas por BacklogPage y DestinationList.
import {
  ETAPAS_REPARACION,
  ETAPA_BANCADA_ID,
  ETAPA_ENTREGADO_ID,
  COLUMNA_ASIGNADO,
  ESPECIALIDAD_LABEL,
  getEtapa,
} from '../../utils/constants';

// "Entregado" no es etapa: soltar ahí abre el modal de entrega (PATCH /orden/{id}/entregar-orden).
export const COLUMNA_ENTREGADO = { id: ETAPA_ENTREGADO_ID, nombre: getEtapa(ETAPA_ENTREGADO_ID).nombre, nota: 'SALE DEL TALLER' };

export const COLUMNAS_BASE = [
  { ...COLUMNA_ASIGNADO, nota: 'SIN TÉCNICO' },
  ...ETAPAS_REPARACION.map((e) => ({ id: e.id, nombre: e.nombre, nota: e.id === ETAPA_BANCADA_ID ? 'NO PIDE TÉCNICO' : '' })),
  COLUMNA_ENTREGADO,
];

// Destinos posibles al mover una tarjeta: todas las columnas menos "Asignado"
export const COLUMNAS_DESTINO = COLUMNAS_BASE.filter((col) => col.id !== null);

export const columnaPorNombre = (nombre) => COLUMNAS_BASE.find((c) => c.nombre === nombre) || null;

// Nombres cortos para los chips del mapa de etapas (móvil)
const NOMBRE_CORTO = {
  'Alistamiento de superficies': 'Alistamiento',
  'Control de calidad': 'Calidad',
  'Listo para entregar': 'Listo',
  Electromecánica: 'Electromec.',
};
export const nombreCorto = (nombre) => NOMBRE_CORTO[nombre] || nombre;

// Una columna está bloqueada para `orden` si es "Asignado", es su columna actual
// o ya figura en su historial de etapas visitadas (HU-19).
export function estaBloqueada(col, orden) {
  if (!orden) return false;
  if (col.id === null) return true;
  if (col.nombre === orden.columna) return true;
  return (orden.etapasVisitadas || []).includes(col.id);
}

// Qué técnico pide una columna destino (texto en mayúsculas para etiquetas mono)
export function notaTecnico(col) {
  if (col.id === ETAPA_ENTREGADO_ID) return 'SALE DEL TALLER';
  const etapa = getEtapa(col.id);
  if (!etapa || !etapa.especialidad) return 'NO PIDE TÉCNICO';
  return `TÉCNICO ${(ESPECIALIDAD_LABEL[etapa.especialidad] || etapa.especialidad).toUpperCase()}`;
}
