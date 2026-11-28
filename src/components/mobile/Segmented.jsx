// Control segmentado (una opción entre pocas): radiogroup de botones de 48 px. Las flechas cambian la opción.
import React, { useRef } from 'react';

const PASOS = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

export default function Segmented({ opciones = [], valor, onChange, ariaLabel }) {
  const refs = useRef([]);
  const indiceActual = opciones.findIndex((o) => o.id === valor);

  const onKeyDown = (e, i) => {
    let destino;
    if (e.key in PASOS) destino = (i + PASOS[e.key] + opciones.length) % opciones.length;
    else if (e.key === 'Home') destino = 0;
    else if (e.key === 'End') destino = opciones.length - 1;
    else return;
    e.preventDefault();
    refs.current[destino]?.focus();
    if (onChange) onChange(opciones[destino].id);
  };

  return (
    <div
      className="grc-segmented"
      role="radiogroup"
      aria-label={ariaLabel}
      style={{ gridTemplateColumns: `repeat(${Math.max(opciones.length, 1)}, 1fr)` }}
    >
      {opciones.map((o, i) => {
        const activo = o.id === valor;
        // Roving tabindex: solo la opción activa (o la primera si no hay) entra en el orden de Tab
        const enTab = activo || (indiceActual === -1 && i === 0);
        return (
          <button
            key={o.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={activo}
            tabIndex={enTab ? 0 : -1}
            className={`grc-segmented-op${activo ? ' grc-segmented-activo' : ''}`}
            onClick={() => onChange && onChange(o.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
