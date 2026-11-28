import React from 'react';

// Línea de tiempo vertical de etapas (Ficha › Reparación en móvil). Solo presentación: el padre calcula los estados.
// etapas: [{
//   id, nombre,
//   estado: 'completada' | 'actual' | 'pendiente',
//   detalle,                // texto secundario (técnico, "Completada · 13 NOV · …", especialidad…)
//   tecnico,                // solo 'actual'
//   diasTexto,              // solo 'actual': "6 días" → "EN CURSO · 6 días"
//   alerta,                 // solo 'actual': 'critico' | 'vencido' | 'proximo' | 'normal'
//   ctaLabel, onMover,      // solo 'pendiente': fila de 48 px "Mover aquí ›" (sin onMover no es interactiva)
//   onObservar,             // 'completada': botón de 44 px con lápiz
// }]

const IconCheck = () => (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

const IconLapiz = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

const ESTADO_TEXTO = { completada: 'Completada', actual: 'En curso', pendiente: 'Pendiente' };

function Contenido({ e }) {
  if (e.estado === 'actual') {
    const critica = e.alerta === 'critico' || e.alerta === 'vencido';
    return (
      <div className="ficha-tl-actual">
        <div className="ficha-tl-actual-top">
          <span className="ficha-tl-nombre">{e.nombre}</span>
          <span className="ficha-tl-encurso">EN CURSO{e.diasTexto ? ` · ${e.diasTexto}` : ''}</span>
        </div>
        {e.tecnico && <div className="ficha-tl-tecnico">{e.tecnico}</div>}
        {e.detalle && (
          <div className={`ficha-tl-dias ficha-tl-alerta-${e.alerta || 'normal'}`}>
            {e.detalle}
            {critica && <span className="ficha-tl-alerta-txt"> · {e.alerta === 'vencido' ? 'VENCIDA' : 'CRÍTICA'}</span>}
          </div>
        )}
      </div>
    );
  }

  if (e.estado === 'completada') {
    return (
      <div className="ficha-tl-fila">
        <div className="ficha-tl-textos">
          <div className="ficha-tl-nombre">{e.nombre}</div>
          {e.detalle && <div className="ficha-tl-detalle">{e.detalle}</div>}
        </div>
        {e.onObservar && (
          <button type="button" className="ficha-tl-obs" aria-label={`Observación de ${e.nombre}`} onClick={e.onObservar}>
            <IconLapiz />
          </button>
        )}
      </div>
    );
  }

  const textos = (
    <span className="ficha-tl-textos">
      <span className="ficha-tl-nombre ficha-tl-nombre-pendiente">{e.nombre}</span>
      {e.detalle && <span className="ficha-tl-detalle ficha-tl-detalle-pendiente">{e.detalle}</span>}
    </span>
  );
  if (!e.onMover) return <div className="ficha-tl-fila ficha-tl-pendiente">{textos}</div>;
  return (
    <button
      type="button"
      className="ficha-tl-fila ficha-tl-pendiente ficha-tl-mover"
      aria-label={`${e.ctaLabel || 'Mover aquí'}: ${e.nombre}`}
      onClick={e.onMover}
    >
      {textos}
      <span className="ficha-tl-cta" aria-hidden="true">
        {e.ctaLabel || 'MOVER AQUÍ'} ›
      </span>
    </button>
  );
}

export default function StageTimeline({ etapas = [], ariaLabel = 'Proceso de reparación' }) {
  return (
    <ol className="ficha-timeline" aria-label={ariaLabel}>
      {etapas.map((e, i) => (
        <li
          key={e.id}
          className={`ficha-tl-item is-${e.estado}`}
          aria-current={e.estado === 'actual' ? 'step' : undefined}
          data-estado={e.estado}
        >
          <div className="ficha-tl-riel" aria-hidden="true">
            <span className="ficha-tl-punto">{e.estado === 'completada' && <IconCheck />}</span>
            {i < etapas.length - 1 && <span className="ficha-tl-linea" />}
          </div>
          <div className="ficha-tl-cuerpo">
            <span className="grc-visually-hidden">{ESTADO_TEXTO[e.estado]}: </span>
            <Contenido e={e} />
          </div>
        </li>
      ))}
    </ol>
  );
}
