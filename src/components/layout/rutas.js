// Helpers puros del encabezado según la ruta (sin React, para poder testearlos).
// Jerarquía móvil (diseno-referencia/movil/rediseno.dc.html · 02):
//   raíz    → destinos de la barra inferior y de "Más" (encabezado con título + SINC.)
//   detalle → se llega desde una raíz; botón ← arriba y barra inferior visible
//   tarea   → pantalla completa con ✕ y sin barra inferior (Nueva orden y Hoja de valoración)
import { TIPOS_AVISO } from '../../utils/constants';
import { puedeEditarTecnicos } from '../../utils/permissions';
import { fmtFecha, fmtFechaCorta, fmtOrden } from '../../utils/format';

// Partes no vacías de la ruta: '/ficha/2481/' → ['ficha', '2481']
const partes = (pathname = '') => pathname.split('/').filter(Boolean);

// 'raiz' | 'detalle' | 'tarea'
export function tipoPantalla(pathname) {
  const [modulo, sub, extra] = partes(pathname);
  if (modulo === 'nueva-orden') return 'tarea';
  if (modulo === 'valoracion' && sub) return 'tarea';
  if (modulo === 'alertas' && sub === 'avisos' && extra) return 'detalle';
  if (modulo === 'ficha' && sub) return 'detalle';
  if (modulo === 'talleres' && sub) return 'detalle';
  return 'raiz';
}

// A dónde vuelve ← / ✕ cuando no hay historial dentro de la app. null en las raíces.
export function rutaPadre(pathname) {
  const [modulo, sub] = partes(pathname);
  if (tipoPantalla(pathname) === 'raiz') return null;
  if (modulo === 'nueva-orden') return '/alertas';
  if (modulo === 'alertas' && sub === 'avisos') return '/alertas';
  return `/${modulo}`;
}

// [título, subtítulo] del encabezado. `movil` usa los textos cortos del prototipo de 390 px;
// sin él devuelve exactamente los del escritorio.
export function tituloPara(pathname, rol, movil = false) {
  const [modulo, sub, extra] = partes(pathname);
  const ahora = new Date();
  if (modulo === 'alertas' && sub === 'avisos') {
    const titulo = (TIPOS_AVISO[extra] || {}).titulo || 'Avisos';
    return [titulo, movil ? 'LISTA DE AVISOS' : 'LISTA DE AVISOS · ALERTAS DE ENTREGA'];
  }
  if (modulo === 'alertas') return ['Alertas', `PANEL OPERATIVO · ${movil ? fmtFechaCorta(ahora) : fmtFecha(ahora)}`];
  if (modulo === 'backlog') return [movil ? 'Tablero' : 'Backlog', 'TABLERO DE ETAPAS'];
  if (modulo === 'ficha') {
    if (movil && sub) return ['Ficha', `${fmtOrden(sub)} · FICHA`];
    return ['Buscar placa', movil ? 'FICHA DE LA ORDEN' : 'FICHA DE LA ORDEN DE TRABAJO'];
  }
  if (modulo === 'ordenes') return ['Órdenes', movil ? 'ÓRDENES DEL TALLER' : 'ÓRDENES DE REPARACIÓN DEL TALLER'];
  if (modulo === 'nueva-orden') return ['Nueva orden', movil ? 'CLIENTE, VEHÍCULO Y ORDEN' : 'REGISTRO DE CLIENTE, VEHÍCULO Y ORDEN'];
  if (modulo === 'valoracion') {
    if (movil && sub) return [`Hoja · ${fmtOrden(sub)}`, 'HOJA DE VALORACIÓN'];
    return ['Valoración', movil ? 'HOJA DE PIEZAS · CESVI' : 'HOJA DE PIEZAS · CESVI COLOMBIA'];
  }
  if (modulo === 'tecnicos') {
    const base = movil ? 'CATÁLOGO DE TÉCNICOS' : 'CATÁLOGO DE TÉCNICOS DEL TALLER';
    return ['Técnicos', puedeEditarTecnicos(rol) ? base : 'CATÁLOGO DE TÉCNICOS · SOLO LECTURA'];
  }
  if (modulo === 'agendas') return ['Agendas', movil ? 'CITAS DEL TALLER' : 'CITAS DE VALORACIÓN, INGRESO Y ENTREGA'];
  if (modulo === 'configuracion') return ['Configuración del taller', movil ? 'AGENDA Y HORARIOS' : 'AGENDA, HORARIOS Y DÍAS CERRADOS'];
  if (modulo === 'usuarios') return ['Usuarios', movil ? 'CUENTAS Y ROLES' : 'CUENTAS Y ROLES DEL SISTEMA'];
  if (modulo === 'talleres') {
    if (extra === 'usuarios') return ['Usuarios del taller', movil ? 'CUENTAS DEL TALLER' : 'CUENTAS DEL TALLER'];
    return ['Talleres', movil ? 'CONSOLA GLOBAL' : 'CONSOLA GLOBAL DE TALLERES'];
  }
  return ['Servimacromotor', 'GRC'];
}
