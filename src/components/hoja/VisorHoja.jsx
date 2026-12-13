import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../ui';
import { useEsMovil } from '../../hooks/useMediaQuery';
import { HOJA_ALTO, HOJA_ANCHO } from '../../utils/pdfHoja';
import useDescargaPdf from './useDescargaPdf';
import usePantallaCompleta from './usePantallaCompleta';
import '../../styles/Hoja.css';

export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 2.5;
const PASO = 0.25;
const PADDING_AREA = 24; // 12 px por lado (.visor-area)

const limitar = (z) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z * 100) / 100));

// Visor a pantalla completa de una hoja carta (inventario o valoración): zoom − / % / + / AJUSTAR,
// CERRAR (y Escape) y DESCARGAR PDF desde la misma hoja. Al abrir se ajusta al ancho (máx. 100 %).
// En celular el área admite pellizcar (touch-action: pinch-zoom) y los controles van al pie.
// pdfListo: false mientras faltan imágenes de la hoja (las firmas del inventario).
export default function VisorHoja({ titulo, subtitulo = 'CARTA · 1 PÁGINA', estado, nombreArchivo, pdfListo = true, onCerrar, children }) {
  const esMovil = useEsMovil();
  const tituloId = useId();
  const areaRef = useRef(null);
  const lienzoRef = useRef(null);
  const cerrarRef = useRef(null);
  const [zoomManual, setZoomManual] = useState(null); // null = ajustado al ancho
  const [ajuste, setAjuste] = useState(1);
  const [altoHoja, setAltoHoja] = useState(HOJA_ALTO);
  const { descargar, generando } = useDescargaPdf();

  usePantallaCompleta((e) => {
    if (e.key === 'Escape') onCerrar();
  }, cerrarRef);

  useLayoutEffect(() => {
    const area = areaRef.current;
    if (!area) return undefined;
    const medir = () => {
      const ancho = area.clientWidth - PADDING_AREA;
      setAjuste(ancho > 0 ? limitar(Math.min(1, ancho / HOJA_ANCHO)) : 1);
      if (lienzoRef.current && lienzoRef.current.offsetHeight) setAltoHoja(lienzoRef.current.offsetHeight);
    };
    medir();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => medir());
    ro.observe(area);
    return () => ro.disconnect();
  }, []);

  const zoom = zoomManual ?? ajuste;
  const cambiar = (delta) => setZoomManual(limitar(zoom + delta));

  const controles = (
    <div className="visor-controles">
      <div className="visor-zoom" role="group" aria-label="Zoom">
        <button type="button" aria-label="Reducir zoom" onClick={() => cambiar(-PASO)} disabled={zoom <= ZOOM_MIN}>
          −
        </button>
        <span aria-live="polite">{Math.round(zoom * 100)}%</span>
        <button type="button" aria-label="Aumentar zoom" onClick={() => cambiar(PASO)} disabled={zoom >= ZOOM_MAX}>
          +
        </button>
      </div>
      <Button variant="outline" className="visor-ajustar" onClick={() => setZoomManual(null)}>
        AJUSTAR
      </Button>
      <Button className="visor-pdf" onClick={() => descargar(lienzoRef.current, nombreArchivo)} disabled={!pdfListo || generando}>
        {generando ? 'GENERANDO…' : esMovil ? 'PDF' : 'DESCARGAR PDF'}
      </Button>
    </div>
  );

  return createPortal(
    <div className="visor-hoja" role="dialog" aria-modal="true" aria-labelledby={tituloId}>
      <header className="visor-barra">
        <div className="visor-titulos">
          <div className="visor-sub">{subtitulo}</div>
          <h2 id={tituloId} className="visor-titulo">
            {titulo}
          </h2>
          {estado}
        </div>
        {!esMovil && controles}
        <Button ref={cerrarRef} variant={esMovil ? 'primary' : 'outline'} className="visor-cerrar" onClick={onCerrar}>
          CERRAR
        </Button>
      </header>
      <div ref={areaRef} className="visor-area" data-testid="visor-area">
        <div className="visor-marco" style={{ width: Math.round(HOJA_ANCHO * zoom), height: Math.round(altoHoja * zoom) }}>
          <div ref={lienzoRef} className="hoja-esc-lienzo" style={{ transform: `scale(${zoom})` }}>
            {children}
          </div>
        </div>
      </div>
      {esMovil && <footer className="visor-pie">{controles}</footer>}
    </div>,
    document.body
  );
}
