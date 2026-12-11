// Catálogo de piezas para autocompletar la hoja de valoración (lista aprobada por el taller).
// Se escribe con los nombres que se usan en el taller ("costado", "guardafango", "stop",
// "panorámico") y el lado completo. Es solo una ayuda: la pieza admite texto libre.

const POSICIONES_PUERTA = ['delantera izquierda', 'delantera derecha', 'trasera izquierda', 'trasera derecha'];
const POSICIONES_RUEDA = ['delantero izquierdo', 'delantero derecho', 'trasero izquierdo', 'trasero derecho'];

const FRENTE = [
  'Paragolpes delantero',
  'Soporte central paragolpes delantero',
  'Soportes paragolpes delantero',
  'Rejilla paragolpes delantero',
  'Persiana',
  'Emblema delantero',
  'Capó',
  'Bisagras capó',
  'Panel frontal',
  'Farola izquierda',
  'Farola derecha',
  'Exploradora izquierda',
  'Exploradora derecha',
  'Direccional izquierda',
  'Direccional derecha',
  'Guardafango delantero izquierdo',
  'Guardafango delantero derecho',
  'Guardapolvo delantero izquierdo',
  'Guardapolvo delantero derecho',
  'Radiador',
  'Condensador',
  'Electroventilador',
  'Sensor de parqueo delantero',
];

const LATERALES = [
  ...POSICIONES_PUERTA.map((p) => `Puerta ${p}`),
  'Espejo retrovisor izquierdo',
  'Espejo retrovisor derecho',
  ...POSICIONES_PUERTA.map((p) => `Manija exterior ${p}`),
  ...POSICIONES_PUERTA.map((p) => `Vidrio puerta ${p}`),
  ...POSICIONES_PUERTA.map((p) => `Moldura puerta ${p}`),
  'Estribo izquierdo',
  'Estribo derecho',
  ...['A', 'B', 'C'].flatMap((l) => [`Paral ${l} izquierdo`, `Paral ${l} derecho`]),
  'Costado izquierdo',
  'Costado derecho',
  'Tapa de combustible',
];

const ATRAS = [
  'Paragolpes trasero',
  'Soporte central paragolpes trasero',
  'Soportes paragolpes trasero',
  'Compuerta',
  'Tapa de baúl',
  'Stop izquierdo',
  'Stop derecho',
  'Panel trasero',
  'Piso de baúl',
  'Emblema trasero',
  'Sensor de parqueo trasero',
  'Cámara de reversa',
];

const VIDRIOS_TECHO = ['Panorámico delantero', 'Panorámico trasero', 'Techo'];

const RUEDAS_SUSPENSION = [
  ...POSICIONES_RUEDA.flatMap((p) => [`Rin ${p}`, `Llanta ${p}`]),
  'Tijera delantera izquierda',
  'Tijera delantera derecha',
  ...POSICIONES_RUEDA.map((p) => `Amortiguador ${p}`),
];

export const PIEZAS_CATALOGO = [...FRENTE, ...LATERALES, ...ATRAS, ...VIDRIOS_TECHO, ...RUEDAS_SUSPENSION];

// Minúsculas y sin tildes, para comparar lo escrito con el catálogo
export const normalizarTexto = (texto) =>
  String(texto || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

// Piezas del catálogo que coinciden con lo escrito: cada palabra escrita debe ser el comienzo
// de alguna palabra de la pieza ("parag" → paragolpes; "trasero" también encuentra).
// excluir: nombres que no se ofrecen (p. ej. las piezas ya agregadas con la misma acción).
export function sugerirPiezas(texto, { excluir = [], catalogo = PIEZAS_CATALOGO, max = 8 } = {}) {
  const terminos = normalizarTexto(texto).split(/\s+/).filter(Boolean);
  if (!terminos.length) return [];
  const excluidas = new Set(excluir.map(normalizarTexto));
  const coincidencias = catalogo.filter((pieza) => {
    const norm = normalizarTexto(pieza);
    if (excluidas.has(norm)) return false;
    const palabras = norm.split(/\s+/);
    return terminos.every((t) => palabras.some((p) => p.startsWith(t)));
  });
  // Primero las que empiezan por lo escrito ("parag" → Paragolpes … antes que Soporte central paragolpes …)
  const empiezan = coincidencias.filter((p) => normalizarTexto(p).startsWith(terminos[0]));
  const resto = coincidencias.filter((p) => !normalizarTexto(p).startsWith(terminos[0]));
  return [...empiezan, ...resto].slice(0, max);
}
