// Interruptor rotulado: toda la fila (≥48 px) es el objetivo táctil.
import React, { useId } from 'react';

export default function Switch({ checked = false, onChange, label, descripcion, id, disabled = false }) {
  const idAuto = useId();
  const base = id || `grc-switch-${idAuto}`;
  return (
    <button
      type="button"
      id={base}
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${base}-label`}
      aria-describedby={descripcion ? `${base}-desc` : undefined}
      disabled={disabled}
      className={`grc-switch${checked ? ' grc-switch-on' : ''}`}
      onClick={() => onChange && onChange(!checked)}
    >
      <span className="grc-switch-textos">
        <span id={`${base}-label`} className="grc-switch-label">
          {label}
        </span>
        {descripcion && (
          <span id={`${base}-desc`} className="grc-switch-desc">
            {descripcion}
          </span>
        )}
      </span>
      <span className="grc-switch-pista" aria-hidden="true">
        <span className="grc-switch-punto" />
      </span>
    </button>
  );
}
