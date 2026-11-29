// Lógica pura del inventario de ingreso (sin React): diagrama, armado del payload, progreso y estados.
import {
  CATEGORIA_INVENTARIO,
  ESTADO_ORDEN,
  KILOMETRAJE_MAX,
  NIVELES_COMBUSTIBLE,
  TIPOS_DANO,
  INV_DOCUMENTO_FIRMA_MAX,
} from './constants';

// Documento de quien firma por el cliente: obligatorio, solo dígitos, máx. 10 (contrato 2.2)
export const esCedulaValidaInventario = (v = '') => /^\d+$/.test(v) && v.length <= INV_DOCUMENTO_FIRMA_MAX;

const { TESTIGO, VIDRIO, ACCESORIO, CARROCERIA } = CATEGORIA_INVENTARIO;

// Zonas del diagrama de carrocería (vista superior), por `codigo` del catálogo.
// area: grid-area del CSS · corto: etiqueta dentro de la zona · radio: esquinas del dibujo.
// Las piezas de CARROCERIA que no estén aquí van a la fila "otras piezas".
export const ZONAS_DIAGRAMA = [
  { codigo: 'BUMPER_DEL', area: 'bd', corto: 'Bumper del.', radio: '18px 18px 6px 6px' },
  { codigo: 'GUARDAFANGO_DEL_IZQ', area: 'gi', corto: 'Guardaf.', radio: '12px 6px 6px 6px' },
  { codigo: 'CAPO', area: 'ca', corto: 'Capó', radio: '6px' },
  { codigo: 'GUARDAFANGO_DEL_DER', area: 'gd', corto: 'Guardaf.', radio: '6px 12px 6px 6px' },
  { codigo: 'PUERTA_DEL_IZQ', area: 'pdi', corto: 'Puerta', radio: '6px' },
  { codigo: 'TECHO', area: 'te', corto: 'Techo', radio: '8px' },
  { codigo: 'PUERTA_DEL_DER', area: 'pdd', corto: 'Puerta', radio: '6px' },
  { codigo: 'PUERTA_TRAS_IZQ', area: 'pti', corto: 'Puerta', radio: '6px' },
  { codigo: 'PUERTA_TRAS_DER', area: 'ptd', corto: 'Puerta', radio: '6px' },
  { codigo: 'GUARDAFANGO_TRAS_IZQ', area: 'gti', corto: 'Guardaf.', radio: '6px 6px 6px 12px' },
  { codigo: 'BAUL', area: 'ba', corto: 'Baúl', radio: '6px' },
  { codigo: 'GUARDAFANGO_TRAS_DER', area: 'gtd', corto: 'Guardaf.', radio: '6px 6px 12px 6px' },
  { codigo: 'BUMPER_TRAS', area: 'bt', corto: 'Bumper tras.', radio: '6px 6px 18px 18px' },
];
const ZONA_POR_CODIGO = Object.fromEntries(ZONAS_DIAGRAMA.map((z) => [z.codigo, z]));

export const tipoDano = (id) => TIPOS_DANO.find((t) => t.id === id) || null;
export const etiquetaCombustible = (id) => (NIVELES_COMBUSTIBLE.find((n) => n.id === id) || {}).label || '—';
export const indiceCombustible = (id) => NIVELES_COMBUSTIBLE.findIndex((n) => n.id === id);

// Ordena los tipos como en la leyenda (R, A, G, X)
export const ordenarTipos = (tipos = []) =>
  TIPOS_DANO.map((t) => t.id).filter((id) => tipos.includes(id));

// "Golpe, Rayón"
export const textoTipos = (tipos = []) => ordenarTipos(tipos).map((id) => tipoDano(id).label).join(', ');

// Items de una categoría del catálogo (o de los detalles del GET, que tienen la misma forma)
export const itemsDe = (grupos = [], categoria) => (grupos.find((g) => g.categoria === categoria) || {}).items || [];

// Piezas de carrocería separadas en zonas del diagrama (con su zona) y "otras piezas"
export function piezasCarroceria(piezas = []) {
  const zonas = [];
  const otras = [];
  piezas.forEach((p) => {
    const zona = ZONA_POR_CODIGO[p.codigo];
    if (zona) zonas.push({ ...p, ...zona });
    else otras.push(p);
  });
  return { zonas, otras };
}

// Kilometraje: entero entre 0 y 9.999.999 (string del input → número o null)
export function kilometrajeValido(valor) {
  const s = String(valor ?? '').trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n <= KILOMETRAJE_MAX ? n : null;
}

// 40000 → "40.000"
export const fmtKm = (n) => (n == null || n === '' ? '—' : Number(n).toLocaleString('es-CO').replace(/,/g, '.'));

// Estado inicial del formulario. Los testigos arrancan apagados; vidrios y documentos sin responder.
export const estadoInicial = (orden) => ({
  kilometraje: '',
  nivelCombustible: null,
  testigos: {}, // idItem → true (encendido)
  vidrios: {}, // idItem → true (DAÑO) | false (BUENO)
  accesorios: {}, // idItem → true (SÍ) | false (NO)
  danos: {}, // idItem → [tipos]
  sinDanos: false,
  observaciones: '',
  nombreFirmaCliente: (orden && orden.cliente && orden.cliente.nombre) || '',
  documentoFirmaCliente: ((orden && orden.cliente && orden.cliente.documento) || '').replace(/\D/g, '').slice(0, 10),
});

// Tocar una pieza con la herramienta `tipo` agrega o quita ese tipo de su conjunto de daños.
export function alternarDano(danos, idItem, tipo) {
  const actuales = danos[idItem] || [];
  const nuevos = actuales.includes(tipo) ? actuales.filter((t) => t !== tipo) : ordenarTipos([...actuales, tipo]);
  const copia = { ...danos };
  if (nuevos.length) copia[idItem] = nuevos;
  else delete copia[idItem];
  return copia;
}

export const piezasConDano = (danos) => Object.keys(danos).filter((k) => (danos[k] || []).length).length;

// Checklist del panel PROGRESO. Cada ítem: { id, label, listo, enCurso, detalle }
export function progresoInventario(catalogo, estado, firmas) {
  const vidrios = itemsDe(catalogo, VIDRIO);
  const accesorios = itemsDe(catalogo, ACCESORIO);
  const nVid = vidrios.filter((i) => typeof estado.vidrios[i.idItemInventario] === 'boolean').length;
  const nAcc = accesorios.filter((i) => typeof estado.accesorios[i.idItemInventario] === 'boolean').length;
  const nDanos = piezasConDano(estado.danos);
  const firmante = !!estado.nombreFirmaCliente.trim() && esCedulaValidaInventario(estado.documentoFirmaCliente);
  const nFirmas = (firmas.taller ? 1 : 0) + (firmas.cliente ? 1 : 0);
  const items = [
    { id: 'km', label: 'Kilometraje', listo: kilometrajeValido(estado.kilometraje) !== null, enCurso: estado.kilometraje !== '' },
    { id: 'combustible', label: 'Combustible', listo: !!estado.nivelCombustible },
    { id: 'carroceria', label: 'Carrocería', listo: nDanos > 0 || estado.sinDanos },
    { id: 'vidrios', label: 'Vidrios', listo: nVid === vidrios.length && vidrios.length > 0, enCurso: nVid > 0, detalle: `${nVid}/${vidrios.length}` },
    {
      id: 'accesorios',
      label: 'Documentos y accesorios',
      listo: nAcc === accesorios.length && accesorios.length > 0,
      enCurso: nAcc > 0,
      detalle: `${nAcc}/${accesorios.length}`,
    },
    { id: 'firmas', label: 'Firmas', listo: nFirmas === 2 && firmante, enCurso: nFirmas > 0, detalle: `${nFirmas}/2` },
  ];
  const listos = items.filter((i) => i.listo).length;
  return { items, listos, total: items.length, completo: listos === items.length };
}

// Parte `datos` del POST: la hoja completa (cada ítem activo de TESTIGO, VIDRIO y ACCESORIO una vez)
// y una entrada de `danos` por cada pieza + tipo. "Sin daños visibles" no se envía.
export function armarDatosInventario(catalogo, estado) {
  const detalles = [
    ...itemsDe(catalogo, TESTIGO).map((i) => ({ idItemInventario: i.idItemInventario, marcado: !!estado.testigos[i.idItemInventario] })),
    ...itemsDe(catalogo, VIDRIO).map((i) => ({ idItemInventario: i.idItemInventario, marcado: estado.vidrios[i.idItemInventario] === true })),
    ...itemsDe(catalogo, ACCESORIO).map((i) => ({ idItemInventario: i.idItemInventario, marcado: estado.accesorios[i.idItemInventario] === true })),
  ];
  const idsCarroceria = new Set(itemsDe(catalogo, CARROCERIA).map((i) => i.idItemInventario));
  const danos = [];
  itemsDe(catalogo, CARROCERIA).forEach((i) => {
    if (!idsCarroceria.has(i.idItemInventario)) return;
    ordenarTipos(estado.danos[i.idItemInventario] || []).forEach((tipo) => danos.push({ idItemInventario: i.idItemInventario, tipoDano: tipo }));
  });
  const obs = estado.observaciones.trim();
  return {
    kilometraje: kilometrajeValido(estado.kilometraje),
    nivelCombustible: estado.nivelCombustible,
    observaciones: obs || null,
    nombreFirmaCliente: estado.nombreFirmaCliente.trim(),
    documentoFirmaCliente: estado.documentoFirmaCliente,
    detalles,
    danos,
  };
}

// La orden admite crear o eliminar el acta: ACTIVA y sin entregar
export const ordenAbierta = (orden) =>
  !!orden && orden.estado === ESTADO_ORDEN.ACTIVA && !orden.fechaEntregaReal;

// Qué muestra la pestaña. acta: el GET (null si no hay).
//   'lectura' | 'cerrada-sin-acta' | 'sin-ingreso' | 'formulario'
export function vistaPestana(orden, acta) {
  if (acta) return 'lectura';
  if (!ordenAbierta(orden)) return 'cerrada-sin-acta';
  if (!orden.fechaIngresoReparacion) return 'sin-ingreso';
  return 'formulario';
}
