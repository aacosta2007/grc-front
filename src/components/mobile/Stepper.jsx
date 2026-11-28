// Ajuste numérico − / valor / + con botones de 44 px. Respeta min y max.
import React, { useId } from 'react';

export default function Stepper({ valor = 0, onChange, min = -Infinity, max = Infinity, label, id }) {
  const idAuto = useId();
  const base = id || `grc-stepper-${idAuto}`;
  const cambiar = (n) => {
    const limitado = Math.min(max, Math.max(min, n));
    if (limitado !== valor && onChange) onChange(limitado);
  };
  return (
    <div className="grc-stepper-campo">
      {label && (
        <span id={`${base}-label`} className="grc-stepper-label">
          {label}
        </span>
      )}
      <div id={base} className="grc-stepper" role="group" aria-labelledby={label ? `${base}-label` : undefined}>
        <button type="button" className="grc-stepper-btn" aria-label="Disminuir" disabled={valor <= min} onClick={() => cambiar(valor - 1)}>
          −
        </button>
        <output className="grc-stepper-valor" aria-live="polite">
          {valor}
        </output>
        <button type="button" className="grc-stepper-btn" aria-label="Aumentar" disabled={valor >= max} onClick={() => cambiar(valor + 1)}>
          +
        </button>
      </div>
    </div>
  );
}
