import React, { useRef, useState } from 'react';
import { Alert, Button, Card, ConfirmDialog, Mono } from '../ui';
import { useToast } from '../mobile';
import { useEsMovil } from '../../hooks/useMediaQuery';
import * as valoracionService from '../../services/valoracionService';
import { fmtFechaCorta, fmtOrden, fmtPlaca } from '../../utils/format';
import { estadoValoracionTag, generarZipFotos } from '../../utils/valoracionExport';
import { nombrePdf } from '../../utils/pdfHoja';
import { FILTROS_VALORACION } from '../../utils/constants';
import HojaValoracionDocumento from './HojaValoracionDocumento';
import HojaEscalada from '../hoja/HojaEscalada';
import VisorHoja from '../hoja/VisorHoja';
import VisorFotos from '../hoja/VisorFotos';
import MasAcciones from '../hoja/MasAcciones';
import useDescargaPdf from '../hoja/useDescargaPdf';
import { colorTextoTag } from './colorTextoTag';
import '../../styles/Valoracion.css';

// Fotos de la valoración: se piden al abrir el visor, no al entrar a la pestaña
const cargarFotoValoracion = (foto) => valoracionService.getImagenBlob(foto.id);
const piezasTexto = (n) => `${n} ${n === 1 ? 'PIEZA' : 'PIEZAS'}`;

// Hoja de valoración ya guardada: la misma hoja (HojaValoracionDocumento) en escritorio y celular,
// escalada al ancho, + DESCARGAR PDF (desde esa hoja), VER FOTOS, ZIP, pantalla completa y CESVI.
// Escritorio: hoja hasta 100 % centrada + panel lateral. Celular: CESVI compacto, acciones con ⋯,
// hoja escalada (tocarla abre el visor) e historial.
export default function ValoracionPdfView({ orden, valoracion, onBack, onEditar, onActualizado }) {
  const esMovil = useEsMovil();
  const toast = useToast();
  const hojaRef = useRef(null);
  const { descargar, generando } = useDescargaPdf();
  const [visorAbierto, setVisorAbierto] = useState(false);
  const [fotosAbiertas, setFotosAbiertas] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [marcando, setMarcando] = useState(false);
  const [error, setError] = useState('');

  const cargada = !!valoracion.cargadaCesvi;
  const tag = estadoValoracionTag(cargada ? FILTROS_VALORACION.CARGADAS : FILTROS_VALORACION.SIN_CARGAR);
  const estadoLabel = cargada ? `CARGADA A CESVI · ${fmtFechaCorta(valoracion.cargadaCesviAt)}` : 'PENDIENTE DE CARGA A CESVI';
  const detalles = valoracion.detalles || [];
  const imagenes = valoracion.imagenes || [];
  const nFotos = imagenes.length;
  const archivoPdf = nombrePdf('valoracion', orden.placa, orden.numero ?? orden.id);

  const descargarPdf = () => descargar(hojaRef.current, archivoPdf);

  const descargarZip = async () => {
    setError('');
    try {
      await generarZipFotos(orden, valoracion);
    } catch (e) {
      setError(e.message || 'No se pudo generar el ZIP de fotos.');
    }
  };

  const marcarCesvi = async () => {
    setMarcando(true);
    setError('');
    try {
      const v = await valoracionService.marcarCargadaCesvi(orden.id);
      onActualizado(v);
      setConfirmando(false);
      if (esMovil) toast.mostrar('Valoración marcada como cargada a CESVI', { tipo: 'exito' });
    } catch (e) {
      setError(e.message || 'No se pudo marcar la hoja como cargada a CESVI.');
    } finally {
      setMarcando(false);
    }
  };

  const historial = [
    { fecha: fmtFechaCorta(valoracion.creadaAt), texto: `Hoja generada por ${valoracion.usuario || 'usuario desconocido'} · ${detalles.length} ${detalles.length === 1 ? 'pieza' : 'piezas'}` },
    { fecha: fmtFechaCorta(valoracion.actualizadaAt || valoracion.creadaAt), texto: `${nFotos} ${nFotos === 1 ? 'fotografía adjunta' : 'fotografías adjuntas'}` },
    {
      fecha: cargada ? fmtFechaCorta(valoracion.cargadaCesviAt) : '—',
      texto: cargada ? 'Marcada como cargada a CESVI Colombia' : 'Sin registro de carga a CESVI',
    },
  ];

  const hoja = <HojaValoracionDocumento orden={orden} valoracion={valoracion} />;
  const textoPdf = generando ? 'GENERANDO PDF…' : 'DESCARGAR PDF';

  const extras = (
    <>
      <ConfirmDialog
        open={confirmando}
        title="Marcar como cargada a CESVI"
        message={`¿Confirmas que la hoja de valoración de ${fmtPlaca(orden.placa)} (${fmtOrden(orden.numero)}) ya fue cargada a la plataforma de CESVI Colombia?`}
        confirmLabel="MARCAR CARGADA"
        busy={marcando}
        onConfirm={marcarCesvi}
        onCancel={() => setConfirmando(false)}
      />
      {visorAbierto && (
        <VisorHoja
          titulo={`HOJA DE VALORACIÓN · ${fmtPlaca(orden.placa)}`}
          estado={<Mono color={tag.color}>{estadoLabel}</Mono>}
          nombreArchivo={archivoPdf}
          onCerrar={() => setVisorAbierto(false)}
        >
          {hoja}
        </VisorHoja>
      )}
      {fotosAbiertas && (
        <VisorFotos
          titulo="FOTOS DE LA VALORACIÓN"
          etiqueta={fmtOrden(orden.numero ?? orden.id)}
          fotos={imagenes}
          cargarBlob={cargarFotoValoracion}
          onCerrar={() => setFotosAbiertas(false)}
        />
      )}
    </>
  );

  // ───────── Celular: CESVI compacto + acciones + la misma hoja escalada + historial ─────────
  if (esMovil) {
    return (
      <div className="val-movil">
        {error && <Alert type="error">{error}</Alert>}

        <section className="val-estado" style={{ borderColor: tag.color }} aria-label="CESVI Colombia">
          <div className="val-estado-fila">
            <span className="val-estado-label" style={{ color: colorTextoTag(tag.color) }}>
              {estadoLabel}
            </span>
            <span className="val-estado-conteo">{piezasTexto(detalles.length)}</span>
          </div>
          {!cargada && (
            <Button block variant="outline" className="val-estado-btn" onClick={() => setConfirmando(true)}>
              MARCAR COMO CARGADA A CESVI
            </Button>
          )}
          <div className="hoja-acciones-fila">
            <Button onClick={descargarPdf} disabled={generando}>
              {textoPdf}
            </Button>
            <Button variant="outline" onClick={() => setFotosAbiertas(true)} disabled={nFotos === 0}>
              VER FOTOS ({nFotos})
            </Button>
            <MasAcciones
              etiqueta="Más acciones de la valoración"
              acciones={[
                onEditar && { label: 'EDITAR HOJA', onClick: onEditar },
                { label: `DESCARGAR ZIP DE FOTOS (${nFotos})`, onClick: descargarZip, disabled: nFotos === 0 },
              ]}
            />
          </div>
        </section>

        <HojaEscalada hojaRef={hojaRef} onAmpliar={() => setVisorAbierto(true)} etiquetaAmpliar={`Ampliar la hoja de valoración ${fmtPlaca(orden.placa)}`}>
          {hoja}
        </HojaEscalada>

        <section className="val-movil-hist" aria-label="Historial">
          <div className="val-movil-conteo">HISTORIAL</div>
          {historial.map((h, i) => (
            <div className="val-hist-row" key={i}>
              <span className="val-movil-hist-fecha">{h.fecha}</span>
              <div className="val-movil-hist-texto">{h.texto}</div>
            </div>
          ))}
        </section>

        {extras}
      </div>
    );
  }

  return (
    <div>
      <div className="val-pdfview-head">
        <div>
          <div className="val-pdfview-title">HOJA DE VALORACIÓN · {fmtPlaca(orden.placa)}</div>
          <Mono color={tag.color} style={{ marginTop: 6, display: 'inline-block' }}>
            {estadoLabel}
          </Mono>
        </div>
        {onBack && (
          <Button variant="outline" onClick={onBack}>
            ← VOLVER ATRÁS
          </Button>
        )}
      </div>

      {error && (
        <Alert type="error" style={{ marginTop: 14 }}>
          {error}
        </Alert>
      )}

      <div className="val-pdfview-grid">
        <section className="hoja-panel" aria-label="Hoja de valoración">
          <div className="hoja-panel-cab">
            <span>HOJA.PDF · {piezasTexto(detalles.length)} · 1 PÁGINA</span>
            <span style={{ color: colorTextoTag(tag.color) }}>{estadoLabel}</span>
          </div>
          <HojaEscalada hojaRef={hojaRef}>
            {hoja}
          </HojaEscalada>
        </section>

        <div className="val-side">
          <Card style={{ padding: 16 }}>
            <div className="grc-panel-title" style={{ fontSize: 15 }}>
              Hoja
            </div>
            <div className="val-side-actions">
              <Button block onClick={descargarPdf} disabled={generando}>
                {textoPdf}
              </Button>
              <Button variant="outline" block onClick={() => setFotosAbiertas(true)} disabled={nFotos === 0}>
                VER FOTOS ({nFotos})
              </Button>
              <Button variant="outline" block onClick={descargarZip} disabled={nFotos === 0}>
                DESCARGAR ZIP DE FOTOS ({nFotos})
              </Button>
              <Button variant="outline" block onClick={() => setVisorAbierto(true)}>
                PANTALLA COMPLETA
              </Button>
              {onEditar && (
                <Button variant="outline" block onClick={onEditar}>
                  EDITAR HOJA
                </Button>
              )}
            </div>
          </Card>

          <Card style={{ padding: 16, borderColor: tag.color }} role="region" aria-label="CESVI Colombia">
            <Mono color={colorTextoTag(tag.color)}>{estadoLabel}</Mono>
            <div className="grc-panel-title" style={{ fontSize: 15, marginTop: 6 }}>
              CESVI Colombia
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--sub)', marginTop: 8, lineHeight: 1.5 }}>
              {cargada
                ? 'Esta hoja ya fue cargada manualmente a la plataforma de la aseguradora. Si cambia el alcance, actualiza la hoja y vuelve a subirla.'
                : 'Descarga la hoja y el ZIP de fotos, súbelos a CESVI Colombia y luego marca la valoración como cargada.'}
            </div>
            {!cargada && (
              <div className="val-side-actions">
                <Button block onClick={() => setConfirmando(true)}>
                  MARCAR COMO CARGADA A CESVI
                </Button>
              </div>
            )}
          </Card>

          <Card style={{ padding: 16 }}>
            <Mono color="var(--muted)">HISTORIAL</Mono>
            {historial.map((h, i) => (
              <div className="val-hist-row" key={i}>
                <Mono color="var(--muted)" style={{ width: 52, flex: '0 0 52px' }}>
                  {h.fecha}
                </Mono>
                <div style={{ fontSize: 12.5, color: 'var(--sub)', lineHeight: 1.4 }}>{h.texto}</div>
              </div>
            ))}
          </Card>
        </div>
      </div>

      {extras}
    </div>
  );
}
