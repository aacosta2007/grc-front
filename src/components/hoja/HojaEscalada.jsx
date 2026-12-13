import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useEsMovil } from '../../hooks/useMediaQuery';
import { HOJA_ALTO, HOJA_ANCHO, calcularEscala } from '../../utils/pdfHoja';
import '../../styles/Hoja.css';

const IconoLupa = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="M11 8v6M8 11h6M20 20l-4-4" />
  </svg>
);

// Muestra una hoja carta (816×1056) escalada al ancho del contenedor con transform: scale(), y
// reserva el alto escalado para que no quede espacio vacío. Es la misma hoja en escritorio y celular:
// nunca se reemplaza por tarjetas. hojaRef apunta al nodo sin escalar (para el PDF).
// onAmpliar: la hoja se vuelve un botón ("Ampliar la hoja …") y en celular sale la pista para tocarla.
export default function HojaEscalada({ children, maxEscala = 1, alinear = 'centro', onAmpliar, etiquetaAmpliar = 'Ampliar la hoja', hojaRef }) {
  const esMovil = useEsMovil();
  const contRef = useRef(null);
  const lienzoRef = useRef(null);
  const [disponible, setDisponible] = useState(0);
  const [altoHoja, setAltoHoja] = useState(HOJA_ALTO);

  const setLienzo = useCallback(
    (el) => {
      lienzoRef.current = el;
      if (hojaRef) hojaRef.current = el;
    },
    [hojaRef]
  );

  useLayoutEffect(() => {
    const cont = contRef.current;
    if (!cont) return undefined;
    const medir = (entradas) => {
      const entrada = Array.isArray(entradas) ? entradas.find((e) => e.target === cont) : null;
      const ancho = entrada && entrada.contentRect ? entrada.contentRect.width : cont.clientWidth;
      if (entrada || !Array.isArray(entradas)) setDisponible(ancho || 0);
      const lienzo = lienzoRef.current;
      if (lienzo && lienzo.offsetHeight) setAltoHoja(lienzo.offsetHeight);
    };
    medir();
    if (typeof ResizeObserver === 'undefined') {
      const onResize = () => medir();
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }
    const ro = new ResizeObserver(medir);
    ro.observe(cont);
    if (lienzoRef.current) ro.observe(lienzoRef.current);
    return () => ro.disconnect();
  }, []);

  const escala = calcularEscala(disponible, maxEscala);

  return (
    <div ref={contRef} className={`hoja-esc${alinear === 'izquierda' ? ' is-izquierda' : ''}`}>
      <div
        className={`hoja-esc-marco${onAmpliar ? ' is-ampliable' : ''}`}
        data-escala={escala.toFixed(3)}
        style={{ width: Math.round(HOJA_ANCHO * escala), height: Math.round(altoHoja * escala) }}
      >
        <div ref={setLienzo} className="hoja-esc-lienzo" style={{ transform: `scale(${escala})` }}>
          {children}
        </div>
        {onAmpliar && <button type="button" className="hoja-esc-ampliar" aria-label={etiquetaAmpliar} onClick={onAmpliar} />}
      </div>
      {onAmpliar && esMovil && (
        <div className="hoja-esc-pista">
          <IconoLupa />
          TOCA LA HOJA PARA AMPLIAR
        </div>
      )}
    </div>
  );
}
