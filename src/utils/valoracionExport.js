// ZIP de fotos de la hoja de valoración (jszip), más helpers de orden/agrupación de piezas y de
// estado visual compartidos por los componentes de src/components/valoracion.
// El PDF de la hoja sale de la misma hoja de la pantalla: utils/pdfHoja.js.
import JSZip from 'jszip';
import { ACCION_PIEZA, FILTROS_VALORACION } from './constants';
import { getImagenBlob } from '../services/valoracionService';

// ── Estado visual del módulo de valoración (lista, resumen, hoja, vista PDF) ──
const ESTADO_TAG = {
  [FILTROS_VALORACION.SIN_VALORAR]: { label: 'SIN VALORAR', color: 'var(--red)' },
  [FILTROS_VALORACION.SIN_CARGAR]: { label: 'PENDIENTE CESVI', color: 'var(--accent)' },
  [FILTROS_VALORACION.CARGADAS]: { label: 'EN CESVI', color: 'var(--green)' },
};

export const estadoValoracionTag = (estado) => ESTADO_TAG[estado] || { label: estado || '—', color: 'var(--sub)' };

// ── Orden de piezas: bloques SUSTITUIR, REPARAR, PINTAR y D/M (mismo orden que el backend);
// alfabético dentro de cada bloque ──
const piezasDe = (detalles, accion) =>
  detalles.filter((d) => d.accion === accion).sort((a, b) => a.pieza.localeCompare(b.pieza, 'es'));

export function agruparBloques(detalles = []) {
  return [
    { accion: ACCION_PIEZA.SUSTITUIR, titulo: 'SUSTITUIR', items: piezasDe(detalles, ACCION_PIEZA.SUSTITUIR), vacio: 'Ninguna pieza por sustituir' },
    { accion: ACCION_PIEZA.REPARAR, titulo: 'REPARAR', items: piezasDe(detalles, ACCION_PIEZA.REPARAR), vacio: 'Ninguna pieza por reparar' },
    { accion: ACCION_PIEZA.PINTAR, titulo: 'PINTAR', items: piezasDe(detalles, ACCION_PIEZA.PINTAR), vacio: 'Ninguna pieza por pintar' },
    {
      accion: ACCION_PIEZA.DESMONTE_MONTE,
      titulo: 'DESMONTE Y MONTE',
      items: piezasDe(detalles, ACCION_PIEZA.DESMONTE_MONTE),
      vacio: 'Ninguna pieza por desmontar y montar',
    },
  ];
}

// ── Descarga de un blob generado en memoria ──
function descargarBlob(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ── Decodifica una data URL (base64 o URL-encoded, p.ej. un SVG de prueba) a bytes ──
function decodificarDataUrl(dataUrl) {
  const match = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/.exec(dataUrl || '');
  if (!match) throw new Error('Formato de imagen no soportado');
  const [, mimeCrudo, esBase64, contenido] = match;
  const mime = mimeCrudo || 'application/octet-stream';
  if (esBase64) {
    const binario = atob(contenido);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i);
    return { bytes, mime };
  }
  const bytes = new TextEncoder().encode(decodeURIComponent(contenido));
  return { bytes, mime: mime === 'application/octet-stream' ? 'image/svg+xml' : mime };
}

const EXT_POR_MIME = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/bmp': 'bmp',
};

function extensionDe(mime, nombre) {
  if (EXT_POR_MIME[mime]) return EXT_POR_MIME[mime];
  const m = /\.([a-zA-Z0-9]+)$/.exec(nombre || '');
  return m ? m[1].toLowerCase() : 'jpg';
}

// ── ZIP con las fotografías de la valoración ──
export async function generarZipFotos(orden, valoracion) {
  const imagenes = (valoracion && valoracion.imagenes) || [];
  if (!imagenes.length) throw new Error('La valoración no tiene fotografías para descargar.');
  const zip = new JSZip();
  for (let i = 0; i < imagenes.length; i += 1) {
    const img = imagenes[i];
    let bytes;
    let mime;
    if (img.id) {
      // Foto guardada en el backend: se descarga con token y se añade al ZIP.
      const blob = await getImagenBlob(img.id);
      bytes = new Uint8Array(await blob.arrayBuffer());
      mime = blob.type;
    } else {
      ({ bytes, mime } = decodificarDataUrl(img.url));
    }
    const ext = extensionDe(mime, img.nombre);
    const base = (img.nombre || `foto_${i + 1}`).replace(/\.[a-zA-Z0-9]+$/, '');
    zip.file(`${String(i + 1).padStart(2, '0')}_${base}.${ext}`, bytes);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  descargarBlob(blob, `fotos_${orden.placa}.zip`);
}
