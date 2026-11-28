import React from 'react';

// Bloque de datos "etiqueta → valor" (Ficha › Información). En escritorio se ve como la tarjeta de siempre;
// en móvil (≤900 px) la etiqueta va a la izquierda en mono 11 px --muted y el valor de 15 px a la derecha.
// filas: [{ k, v }]
export default function KeyValueList({ titulo, filas = [] }) {
  return (
    <section className="grc-card ficha-info-block">
      {titulo && (
        <div className="grc-card-header">
          <h3 className="grc-panel-title ficha-kv-titulo">{titulo}</h3>
        </div>
      )}
      <dl className="ficha-info-rows ficha-kv">
        {filas.map((f) => (
          <div key={f.k} className="ficha-info-row">
            <dt className="grc-mono grc-muted ficha-kv-k">{f.k}</dt>
            <dd className="ficha-info-row-valor ficha-kv-v">{f.v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
