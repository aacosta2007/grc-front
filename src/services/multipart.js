// Cuerpo multipart de las rutas que reciben nota + fotos en una sola petición:
//   parte "datos"    → el JSON del RequestDto (application/json)
//   parte "archivos" → 0..n fotos (se repite la parte por cada archivo)
//   extras (opcional) → partes con nombre propio, p. ej. las firmas del inventario:
//                       { firmaTaller: { blob, nombre: 'firma-taller.png' }, ... }
// No se fija Content-Type: axios deja que el navegador ponga multipart/form-data con su boundary.
export function aFormData(datos, archivos = [], extras = {}) {
  const form = new FormData();
  form.append('datos', new Blob([JSON.stringify(datos)], { type: 'application/json' }));
  Object.entries(extras || {}).forEach(([parte, { blob, nombre }]) => form.append(parte, blob, nombre));
  (archivos || []).forEach((archivo) => form.append('archivos', archivo));
  return form;
}
