// Reglas de presentación de las órdenes que comparten la lista de Órdenes y la ficha:
// grupo, etapa/estado visible, insignia de alerta y las acciones con el motivo cuando no aplican.
import { ESTADO_ORDEN, ROLES, UBICACION } from './constants';

export const esActiva = (o) => !!o && o.estado === ESTADO_ORDEN.ACTIVA;
export const esCerrada = (o) => !!o && o.estado === ESTADO_ORDEN.CERRADA;
export const esCancelada = (o) => !!o && o.estado === ESTADO_ORDEN.CANCELADA;
// Orden que todavía admite cambios (editar, fechas, etapas, valoración): activa y sin entregar
export const esEditable = (o) => esActiva(o) && !o.fechaEntregaReal;

// Pestaña de la lista a la que pertenece una orden
export const grupoDe = (o) => {
  if (esCancelada(o)) return 'canceladas';
  if (esCerrada(o)) return 'cerradas';
  return o.ubicacionActual === UBICACION.EN_TALLER ? 'taller' : 'fuera';
};

// Etiqueta corta del estado de la orden (ficha de búsqueda, chips)
export const etiquetaEstado = (o) => {
  if (esCancelada(o)) return 'CANCELADA';
  if (esCerrada(o)) return o.fechaEntregaReal ? 'ENTREGADA' : 'CERRADA SIN ENTREGA';
  return 'EN PROCESO';
};

// Etapa y subtítulo visibles en la lista: { texto, color, sub }
export const etapaVisible = (o, fmtCorta) => {
  if (esCancelada(o)) return { texto: 'Cancelada', color: 'muted', sub: o.fechaEstado ? `Desde ${fmtCorta(o.fechaEstado)}` : '' };
  if (esCerrada(o)) {
    return o.fechaEntregaReal
      ? { texto: 'Entregado', color: 'green', sub: 'Orden cerrada' }
      : { texto: 'Cerrada sin entrega', color: 'sub', sub: o.motivoEstado || 'Sin entrega' };
  }
  if (!o.fechaIngresoReparacion) return { texto: 'Sin ingreso', color: 'muted', sub: o.fechaIngresoCotizar ? 'En cotización' : 'Sin fechas' };
  if (!o.etapaActual) return { texto: 'Asignado', color: 'sub', sub: 'Ingresó sin etapa' };
  return { texto: o.etapaActual, color: 'text', sub: o.tecnicoActual ? o.tecnicoActual.nombre : 'Sin técnico' };
};

// Insignia de la columna "Alerta": { texto, textoCorto, tono: 'rojo'|'naranja'|'verde'|'sub'|'muted', barra }
export const alertaVisible = (o) => {
  if (esCerrada(o)) {
    return o.fechaEntregaReal
      ? { texto: 'ENTREGADA', corto: 'ENTREGADA', tono: 'verde', barra: 'neutra' }
      : { texto: 'SIN ENTREGA', corto: 'SIN ENTREGA', tono: 'sub', barra: 'neutra' };
  }
  if (esCancelada(o)) return { texto: 'CANCELADA', corto: 'CANCELADA', tono: 'muted', barra: 'neutra' };
  if (o.alerta === 'critico') return { texto: 'CRÍTICO', corto: 'CRÍTICO', tono: 'rojo', barra: 'rojo' };
  if (o.alerta === 'vencido') return { texto: 'VENCIDO', corto: 'VENCIDO', tono: 'rojo', barra: 'rojo' };
  if (o.alerta === 'proximo') return { texto: 'PRÓXIMO A VENCER', corto: 'PRÓXIMO', tono: 'naranja', barra: 'naranja' };
  return o.fechaEntregaEstimada
    ? { texto: 'EN PLAZO', corto: 'EN PLAZO', tono: 'muted', barra: 'neutra' }
    : { texto: 'SIN FECHA', corto: 'SIN FECHA', tono: 'muted', barra: 'neutra' };
};

const puedeAdministrar = (rol) => rol === ROLES.ADMIN || rol === ROLES.GERENTE || rol === ROLES.SUPER_ADMIN;
export const MOTIVO_SOLO_ADMIN_CANCELAR = 'Solo un ADMIN o GERENTE puede cancelar';
export const MOTIVO_SOLO_ADMIN_REACTIVAR = 'Solo un ADMIN o GERENTE puede reactivar';

// Acciones de una orden en el menú "⋯" y en la ficha. Las que no aplican llevan `motivo` (se escribe
// debajo, no solo en tooltip: en móvil no hay hover).
// → [{ id, label, disabled, motivo, danger?, separador? }]
export const accionesDe = (o, rol) => {
  const activa = esActiva(o);
  const cerrada = esCerrada(o);
  const cancelada = esCancelada(o);
  const entregada = !!o.fechaEntregaReal;
  const A = (id, label, ok, motivo, extra = {}) => ({ id, label, disabled: !ok, motivo: ok ? '' : motivo, ...extra });

  const lista = [
    A('ficha', 'Ver ficha', true, ''),
    A('editar', 'Editar orden', activa, cerrada ? 'Una orden cerrada ya no se edita.' : 'Reactiva la orden para editarla.'),
    A('observacion', 'Observación de taller', activa || cerrada, 'Una orden cancelada no admite observaciones.'),
    A(
      'entregar',
      'Entregar y cerrar',
      activa && !!o.fechaIngresoReparacion,
      cerrada ? (entregada ? 'La orden ya fue entregada.' : 'La orden ya está cerrada.') : cancelada ? 'La orden está cancelada.' : 'El vehículo no ha ingresado al taller.'
    ),
    A('cerrar', 'Cerrar sin entregar', activa, cerrada ? 'La orden ya está cerrada.' : 'La orden está cancelada.'),
    A(
      'garantia',
      'Abrir garantía',
      cerrada && entregada,
      cancelada ? 'La orden está cancelada.' : cerrada ? 'El vehículo no se entregó reparado: no aplica garantía.' : 'Solo en órdenes entregadas.'
    ),
  ];
  if (cancelada) {
    lista.push(A('reactivar', 'Reactivar orden', puedeAdministrar(rol), MOTIVO_SOLO_ADMIN_REACTIVAR, { separador: true }));
  } else {
    lista.push(
      A('cancelar', 'Cancelar orden', activa && puedeAdministrar(rol), activa ? MOTIVO_SOLO_ADMIN_CANCELAR : 'Una orden cerrada no se puede cancelar.', {
        separador: true,
        danger: true,
      })
    );
  }
  return lista;
};

export const MOTIVOS_CIERRE = [
  'Pérdida total',
  'El cliente retiró el vehículo sin reparar',
  'La aseguradora no autorizó y el cliente no continúa',
  'Se reparó en otro taller',
  'Otro',
];

// El backend recibe un solo motivo (≤ 300): el motivo elegido y, si hay, el detalle.
export const motivoDeCierre = (motivo, detalle) => {
  const d = (detalle || '').trim();
  if (motivo === 'Otro') return d;
  return d ? `${motivo} — ${d}` : motivo;
};

