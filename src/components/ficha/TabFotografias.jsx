import React, { useEffect, useState } from 'react';
import * as observacionService from '../../services/observacionService';
import { Alert, Button, Spinner, Empty, EmptyState, Modal } from '../ui';
import { BottomSheet } from '../mobile';
import { useEsMovil } from '../../hooks/useMediaQuery';
import { fmtFecha } from '../../utils/format';

const IconFoto = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3Z" />
    <circle cx="12" cy="13" r="3" />
  </svg>
);

// Las fotos del backend exigen token: se descargan como blob y se muestran con object URL.
// En modo mock llegan como data-URL (sin tipo), así que se usan directamente.
function FotoImagen({ foto, className, alt, fallback = null }) {
  const [src, setSrc] = useState(foto.tipo ? '' : foto.url || '');
  useEffect(() => {
    if (!foto.tipo) return undefined;
    let activo = true;
    let objectUrl;
    observacionService
      .getFotoBlob(foto.tipo, foto.id)
      .then((blob) => {
        if (!activo) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => {});
    return () => {
      activo = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [foto.tipo, foto.id]);
  if (!src) return fallback;
  return <img src={src} alt={alt} className={className} />;
}

// HU-26 · Galería consolidada de solo lectura (valoración + observaciones). El backend manda el origen ya
// etiquetado: "Valoración", el nombre de la etapa, "Ingreso a cotizar", "Ingreso al taller" o "Entrega".
// Móvil (≤900 px): cuadrícula 2 columnas y visor en hoja inferior con ANTERIOR / SIGUIENTE fijos al pie.
export default function TabFotografias({ orden, irATab }) {
  const esMovil = useEsMovil();
  const [fotos, setFotos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [visorIdx, setVisorIdx] = useState(null);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError('');
    observacionService
      .getFotosOrden(orden.id)
      .then((data) => {
        if (activo) setFotos(data);
      })
      .catch((e) => {
        if (activo) setError(e.message || 'No se pudo cargar la galería.');
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, [orden.id]);

  if (cargando) return <Spinner label="CARGANDO GALERÍA" />;
  if (error) return <Alert type="error">{error}</Alert>;
  if (fotos.length === 0) {
    if (esMovil) return <Empty>ESTA ORDEN AÚN NO TIENE FOTOGRAFÍAS</Empty>;
    return (
      <EmptyState
        icon="camara"
        titulo="Sin fotografías"
        texto="Esta galería reúne las fotos de la orden. Se agregan desde la hoja de valoración o al registrar una observación."
        accion={irATab ? { label: 'IR A VALORACIÓN', onClick: () => irATab('val') } : undefined}
        secundaria={irATab ? { label: 'IR A OBSERVACIONES', onClick: () => irATab('obs') } : undefined}
      />
    );
  }

  const foto = visorIdx != null ? fotos[visorIdx] : null;
  const irAnterior = () => setVisorIdx((i) => (i - 1 + fotos.length) % fotos.length);
  const irSiguiente = () => setVisorIdx((i) => (i + 1) % fotos.length);

  return (
    <div className="ficha-fotos">
      <div className="grc-sub" style={{ fontSize: 13, marginBottom: 13 }}>
        Galería de solo lectura · {fotos.length} {fotos.length === 1 ? 'fotografía' : 'fotografías'} de esta orden
      </div>
      <div className="ficha-fotos-grid">
        {fotos.map((f, idx) => {
          return (
            <button key={`${f.tipo || 'mock'}-${f.id}`} type="button" className="ficha-foto-item" onClick={() => setVisorIdx(idx)}>
              <span className="ficha-foto-thumb" aria-hidden="true">
                <FotoImagen foto={f} alt="Fotografía de la orden" fallback={<IconFoto />} />
              </span>
              <span className="ficha-foto-pie">
                <span className="ficha-foto-label">AGREGADO</span>
                <span className="grc-mono">{fmtFecha(f.fecha)}</span>
                <span className="ficha-foto-autor">{f.autor}</span>
                <span className="grc-mono ficha-foto-rol">{f.rol}</span>
                <span className="ficha-foto-origen">{f.origen}</span>
              </span>
            </button>
          );
        })}
      </div>

      {esMovil ? (
        <BottomSheet
          open={!!foto}
          onClose={() => setVisorIdx(null)}
          title={foto ? `Foto ${visorIdx + 1} de ${fotos.length}` : ''}
          subtitle={foto ? `${foto.origen} · ${foto.autor} · ${fmtFecha(foto.fecha)}` : ''}
          labelledBy="ficha-visor-titulo"
          footer={
            fotos.length > 1 ? (
              <>
                <Button variant="outline" aria-label="Foto anterior" onClick={irAnterior}>
                  ← ANTERIOR
                </Button>
                <Button variant="outline" aria-label="Foto siguiente" onClick={irSiguiente}>
                  SIGUIENTE →
                </Button>
              </>
            ) : null
          }
        >
          {foto && (
            <div className="ficha-visor">
              <FotoImagen foto={foto} alt="Fotografía de la orden" className="ficha-visor-img" fallback={<IconFoto />} />
            </div>
          )}
        </BottomSheet>
      ) : (
      <Modal open={!!foto} onClose={() => setVisorIdx(null)} width={720} labelledBy="ficha-visor-titulo">
        {foto && (
          <div className="ficha-visor">
            <div id="ficha-visor-titulo" className="grc-visually-hidden">
              Fotografía de la orden
            </div>
            <FotoImagen foto={foto} alt="Fotografía de la orden" className="ficha-visor-img" fallback={<IconFoto />} />
            <div className="ficha-visor-controles">
              <button type="button" className="grc-btn grc-btn-outline" aria-label="Foto anterior" onClick={irAnterior}>
                ← ANTERIOR
              </button>
              <span className="grc-mono grc-muted">
                {visorIdx + 1} / {fotos.length}
              </span>
              <button type="button" className="grc-btn grc-btn-outline" aria-label="Foto siguiente" onClick={irSiguiente}>
                SIGUIENTE →
              </button>
            </div>
          </div>
        )}
      </Modal>
      )}
    </div>
  );
}
