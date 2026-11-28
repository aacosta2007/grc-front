// Fila de chips de filtro con scroll horizontal. Cada chip es un botón con aria-pressed y su conteo visible.
import React from 'react';

export default function FilterChips({ opciones = [], valor, onChange, ariaLabel = 'Filtros' }) {
  return (
    <div className="grc-chips" role="group" aria-label={ariaLabel}>
      {opciones.map((o) => {
        const activo = o.id === valor;
        return (
          <button
            key={o.id}
            type="button"
            className={`grc-chip${activo ? ' grc-chip-activo' : ''}`}
            aria-pressed={activo}
            onClick={() => onChange && onChange(o.id)}
          >
            <span>{o.label}</span>
            {o.conteo != null && <span className="grc-chip-conteo">{o.conteo}</span>}
          </button>
        );
      })}
    </div>
  );
}
