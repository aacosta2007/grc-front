import React, { useRef } from 'react';
import { FOTO_TIPOS, FOTOS_MAX_CANTIDAD, MSG_FOTOS_SIN_NOTA } from '../utils/constants';
import { useEsMovil } from '../hooks/useMediaQuery';
import '../styles/AdjuntarFotos.css';

const IconCamara = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3Z" />
    <circle cx="12" cy="13" r="3" />
  </svg>
);

const IconGaleria = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <circle cx="9" cy="9" r="2" />
    <path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
  </svg>
);

// Selector de fotos con preview, compartido por observaciones, cambio de etapa, entrega e ingresos.
// adjuntos: el resultado de useFotosAdjuntas(). sinNota: la nota está vacía (fotos sin nota → aviso).
// En móvil (≤900 px) se divide en "Tomar foto" (cámara trasera) y "Galería"; la validación es la misma.
// Las fotos se comprimen antes de aceptarse: mientras tanto se muestra el avance y el contador N/150.
export default function AdjuntarFotos({ adjuntos, disabled = false, sinNota = false }) {
  const { fotos, agregar, quitar, error, procesando, progreso, max = FOTOS_MAX_CANTIDAD } = adjuntos;
  const esMovil = useEsMovil();
  const camaraRef = useRef(null);
  const galeriaRef = useRef(null);

  const onChange = (e) => {
    const files = e.target.files;
    agregar(files);
    e.target.value = '';
  };

  return (
    <div className="adjfotos">
      {esMovil ? (
        <>
          <div className="adjfotos-botones">
            <button
              type="button"
              className="adjfotos-boton"
              disabled={disabled}
              onClick={() => camaraRef.current?.click()}
            >
              <IconCamara />
              TOMAR FOTO
            </button>
            <button
              type="button"
              className="adjfotos-boton"
              disabled={disabled}
              onClick={() => galeriaRef.current?.click()}
            >
              <IconGaleria />
              GALERÍA
            </button>
          </div>
          <input
            ref={camaraRef}
            type="file"
            accept="image/*"
            capture="environment"
            disabled={disabled}
            onChange={onChange}
            className="grc-visually-hidden"
            tabIndex={-1}
            aria-hidden="true"
            data-testid="adjfotos-camara"
          />
          <input
            ref={galeriaRef}
            type="file"
            accept={FOTO_TIPOS.join(',')}
            multiple
            disabled={disabled}
            onChange={onChange}
            className="grc-visually-hidden"
            tabIndex={-1}
            aria-hidden="true"
            data-testid="adjfotos-galeria"
          />
          <div className="adjfotos-ayuda">JPEG/PNG · hasta {max} fotos</div>
        </>
      ) : (
        <label className={`adjfotos-btn${disabled ? ' is-disabled' : ''}`}>
          ADJUNTAR FOTOS · JPEG/PNG, HASTA {max}
          <input
            type="file"
            accept={FOTO_TIPOS.join(',')}
            multiple
            disabled={disabled}
            onChange={onChange}
            className="grc-visually-hidden"
          />
        </label>
      )}

      {(procesando || fotos.length > 0) && (
        <div className="adjfotos-estado" aria-live="polite">
          {procesando && progreso ? (
            <span className="adjfotos-procesando">
              Comprimiendo fotos… {progreso.hechas}/{progreso.total}
            </span>
          ) : (
            <span />
          )}
          <span className="adjfotos-contador">
            {fotos.length}/{max}
          </span>
        </div>
      )}

      {fotos.length > 0 && (
        <div className="adjfotos-grid">
          {fotos.map((f) => (
            <div key={f.key} className="adjfotos-item">
              <img src={f.url} alt={f.nombre} />
              <button
                type="button"
                className="adjfotos-remove"
                aria-label={`Quitar ${f.nombre}`}
                disabled={disabled}
                onClick={() => quitar(f.key)}
              >
                <span className="adjfotos-remove-x" aria-hidden="true">
                  ×
                </span>
              </button>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="adjfotos-error" role="alert">
          {error}
        </div>
      )}
      {fotos.length > 0 && sinNota && <div className="adjfotos-aviso">{MSG_FOTOS_SIN_NOTA}</div>}
    </div>
  );
}
