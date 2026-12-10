// Acciones de una orden (menú "⋯", hoja móvil y ficha). Las que no aplican quedan deshabilitadas y
// llevan el motivo escrito debajo (no solo en tooltip: en móvil no hay hover).
import React from 'react';

// variante: 'menu' (popover de la tabla) | 'hoja' (móvil y ficha: botones de contorno de 48 px)
export default function ListaAcciones({ acciones, onElegir, variante = 'menu', idBase = 'ord-acc' }) {
  return (
    <ul className={`ord-acciones ord-acciones-${variante}`}>
      {acciones.map((a) => {
        const idMotivo = `${idBase}-${a.id}-motivo`;
        return (
          <li key={a.id} className={a.separador ? 'ord-acciones-sep' : undefined}>
            <button
              type="button"
              className={`ord-accion${a.danger ? ' is-peligro' : ''}`}
              disabled={a.disabled}
              title={a.disabled ? a.motivo : undefined}
              aria-describedby={a.disabled && a.motivo ? idMotivo : undefined}
              onClick={(e) => {
                e.stopPropagation();
                if (!a.disabled) onElegir(a.id);
              }}
            >
              <span className="ord-accion-label">{a.label}</span>
              {a.disabled && a.motivo && (
                <span id={idMotivo} className="ord-accion-motivo">
                  {a.motivo}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
