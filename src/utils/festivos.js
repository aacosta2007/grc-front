// Festivos de Colombia calculados (el backend real los entrega en GET /agenda/festivos; esto lo usa el mock).
const pad = (n) => String(n).padStart(2, '0');
const aISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const suma = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// Domingo de Pascua (algoritmo de Meeus/Jones/Butcher)
export function domingoDePascua(anio) {
  const a = anio % 19;
  const b = Math.floor(anio / 100);
  const c = anio % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(anio, mes - 1, dia);
}

// Ley Emiliani: si no cae lunes, pasa al lunes siguiente
const aLunes = (d) => suma(d, (8 - d.getDay()) % 7);

// [{ fecha: 'YYYY-MM-DD', nombre }] ordenados
export function festivosColombia(anio) {
  const pascua = domingoDePascua(anio);
  const fijo = (m, d, nombre) => ({ fecha: aISO(new Date(anio, m - 1, d)), nombre });
  const emiliani = (m, d, nombre) => ({ fecha: aISO(aLunes(new Date(anio, m - 1, d))), nombre });
  const lista = [
    fijo(1, 1, 'Año Nuevo'),
    emiliani(1, 6, 'Reyes Magos'),
    emiliani(3, 19, 'San José'),
    { fecha: aISO(suma(pascua, -3)), nombre: 'Jueves Santo' },
    { fecha: aISO(suma(pascua, -2)), nombre: 'Viernes Santo' },
    fijo(5, 1, 'Día del Trabajo'),
    { fecha: aISO(suma(pascua, 43)), nombre: 'Ascensión del Señor' },
    { fecha: aISO(suma(pascua, 64)), nombre: 'Corpus Christi' },
    { fecha: aISO(suma(pascua, 71)), nombre: 'Sagrado Corazón de Jesús' },
    emiliani(6, 29, 'San Pedro y San Pablo'),
    fijo(7, 20, 'Día de la Independencia'),
    fijo(8, 7, 'Batalla de Boyacá'),
    emiliani(8, 15, 'Asunción de la Virgen'),
    emiliani(10, 12, 'Día de la Raza'),
    emiliani(11, 1, 'Todos los Santos'),
    emiliani(11, 11, 'Independencia de Cartagena'),
    fijo(12, 8, 'Inmaculada Concepción'),
    fijo(12, 25, 'Navidad'),
  ];
  return lista.sort((x, y) => x.fecha.localeCompare(y.fecha));
}
