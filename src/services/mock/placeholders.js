// Fotos de ejemplo generadas como SVG (data URL) para no depender de archivos externos.
const TONOS = ['#3a3a3a', '#2f2f2f', '#444141', '#353535', '#2b2b2b', '#403d3d'];

export function placeholderFoto(etiqueta = 'FOTO', seed = 0) {
  const fondo = TONOS[seed % TONOS.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">
<rect width="480" height="360" fill="${fondo}"/>
<path d="M90 230 L130 170 Q140 155 160 152 L320 152 Q340 155 352 170 L392 230 Z" fill="#595959"/>
<rect x="80" y="228" width="320" height="42" rx="10" fill="#6b6b6b"/>
<circle cx="150" cy="272" r="24" fill="#1a1a1a"/><circle cx="330" cy="272" r="24" fill="#1a1a1a"/>
<text x="20" y="36" font-family="monospace" font-size="18" fill="#BFBFBF" letter-spacing="2">${etiqueta}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// Igual que placeholderFoto, pero en base64 (como las fotos y firmas guardadas por el mock: dataUrlABlob)
const aBase64 = (svg, tipo = 'image/svg+xml') => `data:${tipo};base64,${btoa(svg)}`;
export const placeholderFotoBase64 = (etiqueta = 'FOTO', seed = 0) =>
  aBase64(decodeURIComponent(placeholderFoto(etiqueta, seed).split(',')[1]));

// Firma de ejemplo (trazo sobre fondo transparente), para el inventario sembrado
export function firmaEjemplo(variante = 0) {
  const trazos = [
    'M20 70 C 60 10, 90 110, 130 50 S 200 20, 230 70 S 300 90, 340 40',
    'M25 60 Q 70 20 110 65 T 190 55 Q 230 30 260 75 L 330 45',
  ];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="110" viewBox="0 0 360 110">
<path d="${trazos[variante % trazos.length]}" fill="none" stroke="#1a1a1a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
  return aBase64(svg);
}

// data URL (base64 o URL-encoded) → Blob, como las descargas reales del backend
export function dataUrlABlob(dataUrl) {
  const coma = dataUrl.indexOf(',');
  const cabecera = dataUrl.slice(0, coma);
  const contenido = dataUrl.slice(coma + 1);
  const tipo = (cabecera.match(/data:([^;,]+)/) || [])[1] || 'application/octet-stream';
  if (!/;base64/.test(cabecera)) return new Blob([decodeURIComponent(contenido)], { type: tipo });
  const bin = atob(contenido);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: tipo });
}
