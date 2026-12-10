const MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const MS_DIA = 24 * 60 * 60 * 1000;

const toDate = (d) => {
  if (d instanceof Date) return d;
  // "YYYY-MM-DD" (LocalDate del backend) → medianoche local, no UTC
  if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const [y, m, day] = d.split('-').map(Number);
    return new Date(y, m - 1, day);
  }
  return new Date(d);
};

export const startOfDay = (d) => {
  const x = toDate(d);
  return new Date(x.getFullYear(), x.getMonth(), x.getDate());
};

// Días calendario completos entre dos fechas (b - a)
export const diffDias = (a, b = new Date()) =>
  Math.round((startOfDay(b) - startOfDay(a)) / MS_DIA);

export const addDias = (d, n) => {
  const x = toDate(d);
  return new Date(x.getTime() + n * MS_DIA);
};

// "24 AGO 2026"
export const fmtFecha = (d) => {
  if (!d) return '—';
  const x = toDate(d);
  return `${String(x.getDate()).padStart(2, '0')} ${MESES[x.getMonth()]} ${x.getFullYear()}`;
};

// "24 AGO"
export const fmtFechaCorta = (d) => {
  if (!d) return '—';
  const x = toDate(d);
  return `${String(x.getDate()).padStart(2, '0')} ${MESES[x.getMonth()]}`;
};

// "08:42"
export const fmtHora = (d) => {
  if (!d) return '';
  const x = toDate(d);
  return `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`;
};

// "24 AGO · 09:12"
export const fmtFechaHora = (d) => (d ? `${fmtFechaCorta(d)} · ${fmtHora(d)}` : '—');

// "25/08/2026"
export const fmtFechaNumerica = (d) => {
  if (!d) return '—';
  const x = toDate(d);
  return `${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')}/${x.getFullYear()}`;
};

// Número de orden: correlativo simple, sin prefijo "OT-"
export const fmtOrden = (id) => `N.º ${id}`;

// "ABC-123"
export const fmtPlaca = (placa = '') =>
  placa.length === 6 ? `${placa.slice(0, 3)}-${placa.slice(3)}` : placa;

export const normalizarPlaca = (v = '') => v.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);

// Cédula colombiana: solo dígitos, máximo 10
export const normalizarCedula = (v = '') => v.replace(/\D/g, '').slice(0, 10);
export const esCedulaValida = (v = '') => /^\d{6,10}$/.test(v);

export const pluralDias = (n, sufijo = 'AQUÍ') => `${n} ${n === 1 ? 'DÍA' : 'DÍAS'} ${sufijo}`.trim();

// ── Datos de personas (formulario de orden y edición de cliente) ──

export const sinTildes = (t = '') => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const soloDigitos = (v = '') => String(v || '').replace(/\D/g, '');

// "1032456789" → "1.032.456.789"
export const fmtDocumento = (d = '') => String(d || '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// Celular para mostrar: "+57 300 111 2233". Acepta 10 dígitos, 57 + 10 o el E.164 del backend ("+573001112233").
export const fmtCelular = (v = '') => {
  let d = soloDigitos(v);
  if (d.length === 12 && d.startsWith('57')) d = d.slice(2);
  if (d.length === 10) return `+57 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
  return d ? `+${d}` : '';
};

// Validaciones en vivo (mismas reglas que el backend). '' = válido o vacío.
export const errorNombre = (v = '') =>
  !v.trim() || /^[\p{L}' ]+$/u.test(v.trim()) ? '' : 'Solo letras y espacios.';

export const errorCelular = (v = '') => {
  if (!v.trim()) return '';
  if (/[^\d\s+-]/.test(v)) return 'Solo números.';
  const n = soloDigitos(v).length;
  return n < 10 || n > 15 ? `Debe tener de 10 a 15 dígitos (lleva ${n}).` : '';
};

export const errorCorreo = (v = '') =>
  !v.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Correo con formato inválido.';
