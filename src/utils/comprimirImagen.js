// Compresión de fotos en el navegador antes de subirlas (todas las rutas con fotos).
// Con el lado mayor a 1920 px y JPEG 0,8 una foto de celular (3–5 MB) queda en unos 300–600 KB,
// así caben hasta 150 fotos por envío. Los PNG también salen como JPEG. Las firmas no pasan por aquí.
import { FOTO_CALIDAD_JPEG, FOTO_LADO_MAX_PX } from './constants';

// Medidas de destino: reduce proporcionalmente si el lado mayor pasa de ladoMax; nunca amplía.
export function medidasDestino(ancho, alto, ladoMax = FOTO_LADO_MAX_PX) {
  const mayor = Math.max(ancho, alto);
  if (!mayor || mayor <= ladoMax) return { ancho, alto };
  const k = ladoMax / mayor;
  return { ancho: Math.max(1, Math.round(ancho * k)), alto: Math.max(1, Math.round(alto * k)) };
}

// 'golpe.png' → 'golpe.jpg'
export const nombreJpg = (nombre = 'foto') => `${nombre.replace(/\.[^./\\]+$/, '') || 'foto'}.jpg`;

const aBlob = (canvas, calidad) =>
  new Promise((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), 'image/jpeg', calidad);
    } catch {
      resolve(null);
    }
  });

// Devuelve un File JPEG comprimido, respetando la orientación EXIF.
// Si el navegador no puede (sin createImageBitmap/canvas o imagen ilegible) devuelve el original:
// la validación normal de tipo y tamaño decide si se acepta.
export async function comprimirImagen(file, { ladoMax = FOTO_LADO_MAX_PX, calidad = FOTO_CALIDAD_JPEG } = {}) {
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const { ancho, alto } = medidasDestino(bitmap.width, bitmap.height, ladoMax);
    const canvas = document.createElement('canvas');
    canvas.width = ancho;
    canvas.height = alto;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    // Fondo blanco: un PNG con transparencia saldría negro en JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, ancho, alto);
    ctx.drawImage(bitmap, 0, 0, ancho, alto);
    const blob = await aBlob(canvas, calidad);
    if (!blob) return file;
    return new File([blob], nombreJpg(file.name), { type: 'image/jpeg', lastModified: file.lastModified });
  } catch {
    return file;
  } finally {
    if (bitmap && typeof bitmap.close === 'function') bitmap.close();
  }
}
