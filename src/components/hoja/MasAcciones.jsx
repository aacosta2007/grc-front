import React, { useState } from 'react';
import { Button } from '../ui';
import { BottomSheet } from '../mobile';
import '../../styles/Hoja.css';

// Botón ⋯ del celular con las acciones secundarias de la hoja, en una hoja inferior.
// acciones: [{ label, onClick, variant?, disabled? }] (las vacías no se muestran).
export default function MasAcciones({ acciones, etiqueta = 'Más acciones', titulo = 'Más acciones' }) {
  const [abierto, setAbierto] = useState(false);
  const visibles = acciones.filter(Boolean);
  if (!visibles.length) return null;

  return (
    <>
      <button
        type="button"
        className="hoja-mas"
        aria-label={etiqueta}
        aria-haspopup="dialog"
        aria-expanded={abierto}
        onClick={() => setAbierto(true)}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="12" cy="5" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="12" cy="19" r="2" />
        </svg>
      </button>
      <BottomSheet open={abierto} onClose={() => setAbierto(false)} title={titulo}>
        <div className="hoja-mas-lista">
          {visibles.map((a) => (
            <Button
              key={a.label}
              block
              variant={a.variant || 'outline'}
              disabled={a.disabled}
              onClick={() => {
                setAbierto(false);
                a.onClick();
              }}
            >
              {a.label}
            </Button>
          ))}
        </div>
      </BottomSheet>
    </>
  );
}
