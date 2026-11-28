// Progreso de un flujo por pasos: segmentos + "PASO n DE total". Accesible como progressbar.
import React from 'react';

export default function ProgressSteps({ pasoActual = 1, total = 1, etiquetas }) {
  const n = Math.max(total, 1);
  const paso = Math.min(Math.max(pasoActual, 1), n);
  const etiqueta = etiquetas?.[paso - 1];
  return (
    <div
      className="grc-progress"
      role="progressbar"
      aria-label="Progreso"
      aria-valuemin={1}
      aria-valuemax={n}
      aria-valuenow={paso}
      aria-valuetext={`Paso ${paso} de ${n}${etiqueta ? `: ${etiqueta}` : ''}`}
    >
      <div className="grc-progress-segmentos" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }} aria-hidden="true">
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className={`grc-progress-seg${i < paso ? ' grc-progress-seg-hecho' : ''}`} />
        ))}
      </div>
      <div className="grc-progress-texto" aria-hidden="true">
        PASO {paso} DE {n}
        {etiqueta ? ` · ${etiqueta}` : ''}
      </div>
    </div>
  );
}
