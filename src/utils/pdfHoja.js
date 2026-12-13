// PDF de una hoja carta (inventario o valoración) a partir de la MISMA hoja que se ve en pantalla:
// lo que se ve es lo que se descarga. Se copia la hoja fuera de pantalla a escala 1 (no la escalada
// del celular) para que salga nítida, se rasteriza con html2canvas (escala 2) y se pone a página
// completa en un PDF carta de una página con jsPDF. html2canvas y jspdf se cargan al pulsar el botón.

export const HOJA_ANCHO = 816; // carta a 96 dpi
export const HOJA_ALTO = 1056;

// Escala para que la hoja quepa en el ancho disponible, sin pasar de maxEscala.
// Sin medida (jsdom, primer render) se usa maxEscala.
export const calcularEscala = (anchoDisponible, maxEscala = 1) =>
  anchoDisponible > 0 ? Math.min(maxEscala, anchoDisponible / HOJA_ANCHO) : maxEscala;

const ESPERA_IMAGEN_MS = 8000;

// Espera a que todas las <img> del contenedor estén cargadas y decodificadas (p. ej. las firmas).
// Una imagen ya terminada (complete) no se espera, aunque haya fallado: su load/error ya ocurrió.
export const imagenesListas = (raiz) =>
  Promise.all(
    [...raiz.querySelectorAll('img')].map((img) =>
      img.complete
        ? img.naturalWidth && img.decode
          ? img.decode().catch(() => {})
          : Promise.resolve()
        : new Promise((r) => {
            img.addEventListener('load', r, { once: true });
            img.addEventListener('error', r, { once: true });
            setTimeout(r, ESPERA_IMAGEN_MS); // una imagen que nunca responde no bloquea el PDF
          })
    )
  );

// Nombre de archivo seguro: "inventario-ABC123-N2481.pdf"
export const nombrePdf = (tipo, placa, numero) =>
  `${tipo}-${String(placa || 'sin-placa').replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'sin-placa'}-N${numero ?? ''}.pdf`;

// elementoHoja: el nodo que contiene la hoja de 816 px (sin transform). nombreArchivo: "....pdf"
export async function descargarHojaPdf(elementoHoja, nombreArchivo) {
  if (!elementoHoja) throw new Error('No se encontró la hoja para generar el PDF.');
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);

  // Copia a escala 1, fuera de pantalla (sin la sombra ni el redondeo de pantalla: ver .hoja-pdf-copia)
  const contenedor = document.createElement('div');
  contenedor.className = 'hoja-pdf-copia';
  contenedor.setAttribute('aria-hidden', 'true');
  Object.assign(contenedor.style, { position: 'fixed', left: '-10000px', top: '0', width: `${HOJA_ANCHO}px`, background: '#FFFFFF' });
  const copia = elementoHoja.cloneNode(true);
  copia.style.transform = 'none';
  contenedor.appendChild(copia);
  document.body.appendChild(contenedor);

  try {
    await imagenesListas(contenedor);
    const canvas = await html2canvas(copia, {
      scale: 2,
      backgroundColor: '#FFFFFF',
      useCORS: true,
      logging: false,
      width: HOJA_ANCHO,
    });
    const doc = new jsPDF({ unit: 'pt', format: 'letter', orientation: 'portrait' });
    const ancho = doc.internal.pageSize.getWidth();
    const alto = doc.internal.pageSize.getHeight();
    // A página completa; si la hoja salió más alta que una carta se reduce sin deformarla
    const proporcion = canvas.width && canvas.height ? canvas.height / canvas.width : alto / ancho;
    const w = proporcion * ancho > alto ? alto / proporcion : ancho;
    const h = Math.min(alto, proporcion * ancho);
    doc.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', (ancho - w) / 2, 0, w, h);
    doc.save(nombreArchivo);
  } finally {
    contenedor.remove();
  }
}
