import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../ui';
import usePantallaCompleta from './usePantallaCompleta';
import '../../styles/Hoja.css';

const SIMULTANEAS = 4; // descargas a la vez (un acta puede tener hasta 150 fotos)

const Flecha = ({ izquierda }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
    <path d={izquierda ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
);

// Visor de las fotos de un documento (inventario o valoración). Las fotos NO se piden al entrar a la
// pestaña: el padre monta este visor al pulsar VER FOTOS (N) y aquí se descargan (cargarBlob(foto) → Blob),
// en orden y de a pocas. Los object URLs se liberan al cerrar. Escape cierra; ← / → cambian de foto.
// fotos: [{ id, nombre }] (debe ser una referencia estable) · etiqueta: p. ej. "N.º 2481"
export default function VisorFotos({ titulo = 'FOTOS', etiqueta, fotos, cargarBlob, onCerrar }) {
  const tituloId = useId();
  const cerrarRef = useRef(null);
  const [indice, setIndice] = useState(0);
  const [urls, setUrls] = useState({}); // id → object URL | null (falló)
  const total = fotos.length;

  const ir = (n) => {
    if (total) setIndice(((n % total) + total) % total);
  };

  usePantallaCompleta((e) => {
    if (e.key === 'Escape') onCerrar();
    else if (e.key === 'ArrowLeft') ir(indice - 1);
    else if (e.key === 'ArrowRight') ir(indice + 1);
  }, cerrarRef);

  useEffect(() => {
    let activo = true;
    const creadas = [];
    const pendientes = [...fotos];
    const siguiente = async () => {
      while (activo && pendientes.length) {
        const foto = pendientes.shift();
        let url = null;
        try {
          const blob = await cargarBlob(foto);
          if (!activo) return;
          url = URL.createObjectURL(blob);
          creadas.push(url);
        } catch {
          url = null;
        }
        if (activo) setUrls((prev) => ({ ...prev, [foto.id]: url }));
      }
    };
    for (let i = 0; i < Math.min(SIMULTANEAS, fotos.length); i += 1) siguiente();
    return () => {
      activo = false;
      creadas.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [fotos, cargarBlob]);

  const actual = fotos[indice];
  const urlActual = actual ? urls[actual.id] : undefined;
  const nombreFoto = (f, i) => f.nombre || `Foto ${i + 1} de ${total}`;

  return createPortal(
    <div className="visor-fotos" role="dialog" aria-modal="true" aria-labelledby={tituloId}>
      <header className="visor-barra">
        <div className="visor-titulos">
          <div className="visor-sub">
            {etiqueta ? `${etiqueta} · ` : ''}
            {total ? `${indice + 1} DE ${total}` : 'SIN FOTOS'}
          </div>
          <h2 id={tituloId} className="visor-titulo">
            {titulo}
          </h2>
        </div>
        <Button ref={cerrarRef} className="visor-cerrar" onClick={onCerrar}>
          CERRAR
        </Button>
      </header>

      <div className="visor-fotos-principal">
        {actual && urlActual && <img src={urlActual} alt={nombreFoto(actual, indice)} />}
        {actual && urlActual === undefined && <span className="visor-fotos-estado">CARGANDO FOTO…</span>}
        {actual && urlActual === null && <span className="visor-fotos-estado">NO SE PUDO CARGAR LA FOTO</span>}
        {total > 1 && (
          <>
            <button type="button" className="visor-fotos-nav is-anterior" aria-label="Foto anterior" onClick={() => ir(indice - 1)}>
              <Flecha izquierda />
            </button>
            <button type="button" className="visor-fotos-nav is-siguiente" aria-label="Foto siguiente" onClick={() => ir(indice + 1)}>
              <Flecha />
            </button>
          </>
        )}
      </div>

      {total > 1 && (
        <div className="visor-fotos-miniaturas" role="group" aria-label="Miniaturas">
          {fotos.map((f, i) => (
            <button
              key={f.id}
              type="button"
              className={`visor-fotos-mini${i === indice ? ' is-activa' : ''}`}
              aria-label={`Ver foto ${i + 1}`}
              aria-current={i === indice ? 'true' : undefined}
              onClick={() => ir(i)}
            >
              {urls[f.id] ? <img src={urls[f.id]} alt="" /> : <span>{String(i + 1).padStart(2, '0')}</span>}
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body
  );
}
