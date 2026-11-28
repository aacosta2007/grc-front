import React, { useMemo, useState } from 'react';
import { Alert, Button, Card, ConfirmDialog, Mono } from '../ui';
import { useToast } from '../mobile';
import { useEsMovil } from '../../hooks/useMediaQuery';
import * as valoracionService from '../../services/valoracionService';
import { fmtFechaCorta, fmtOrden, fmtPlaca } from '../../utils/format';
import { agruparBloques, detalleTexto, estadoValoracionTag, generarPdfValoracion, generarZipFotos } from '../../utils/valoracionExport';
import { FILTROS_VALORACION } from '../../utils/constants';
import PdfViewerModal from './PdfViewerModal';
import HojaValoracionDocumento from './HojaValoracionDocumento';
import { colorTextoTag } from './colorTextoTag';
import '../../styles/Valoracion.css';

// Vista tipo PDF de la hoja de valoración ya guardada: previsualización + descargas + carga a CESVI.
// En móvil (≤900 px): tarjeta de estado CESVI, acciones en cuadrícula y piezas agrupadas por acción.
export default function ValoracionPdfView({ orden, valoracion, onBack, onEditar, onActualizado }) {
  const esMovil = useEsMovil();
  const toast = useToast();
  const [visorAbierto, setVisorAbierto] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [marcando, setMarcando] = useState(false);
  const [error, setError] = useState('');

  const cargada = !!valoracion.cargadaCesvi;
  const tag = estadoValoracionTag(cargada ? FILTROS_VALORACION.CARGADAS : FILTROS_VALORACION.SIN_CARGAR);
  const estadoLabel = cargada ? `CARGADA A CESVI · ${fmtFechaCorta(valoracion.cargadaCesviAt)}` : 'PENDIENTE DE CARGA A CESVI';
  const detalles = valoracion.detalles || [];
  const imagenes = valoracion.imagenes || [];
  const bloques = useMemo(() => agruparBloques(valoracion.detalles || []), [valoracion.detalles]);

  const descargarPdf = () => {
    setError('');
    try {
      generarPdfValoracion(orden, valoracion);
    } catch (e) {
      setError(e.message || 'No se pudo generar el PDF de la hoja.');
    }
  };

  const imprimir = () => window.print();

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
    { fecha: fmtFechaCorta(valoracion.actualizadaAt || valoracion.creadaAt), texto: `${imagenes.length} ${imagenes.length === 1 ? 'fotografía adjunta' : 'fotografías adjuntas'}` },
    {
      fecha: cargada ? fmtFechaCorta(valoracion.cargadaCesviAt) : '—',
      texto: cargada ? 'Marcada como cargada a CESVI Colombia' : 'Sin registro de carga a CESVI',
    },
  ];

  const dialogos = (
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

      {visorAbierto && <PdfViewerModal orden={orden} valoracion={valoracion} onClose={() => setVisorAbierto(false)} />}
    </>
  );

  // ───────── Móvil: estado CESVI arriba, acciones en cuadrícula y piezas agrupadas en vez de la vista previa ─────────
  if (esMovil) {
    return (
      <div className="val-movil">
        {error && <Alert type="error">{error}</Alert>}

        <section className="val-estado" style={{ borderColor: tag.color }} aria-labelledby="val-estado-t">
          <div className="val-estado-label" style={{ color: colorTextoTag(tag.color) }}>
            {estadoLabel}
          </div>
          <div id="val-estado-t" className="val-estado-titulo">
            CESVI Colombia
          </div>
          <p className="val-estado-ayuda">
            {cargada
              ? 'Ya fue cargada a la plataforma. Si cambia el alcance, actualiza la hoja y vuelve a subirla.'
              : 'Descarga la hoja y el ZIP de fotos, súbelos a CESVI Colombia y luego márcala como cargada.'}
          </p>
          {!cargada && (
            <Button block className="val-estado-btn" onClick={() => setConfirmando(true)}>
              MARCAR COMO CARGADA A CESVI
            </Button>
          )}
        </section>

        <div className="val-movil-acciones" role="group" aria-label="Descargas e impresión">
          <Button variant="outline" onClick={() => setVisorAbierto(true)}>
            VER HOJA (PDF)
          </Button>
          <Button variant="outline" onClick={descargarPdf}>
            DESCARGAR PDF
          </Button>
          <Button variant="outline" onClick={descargarZip} disabled={imagenes.length === 0}>
            ZIP FOTOS ({imagenes.length})
          </Button>
          <Button variant="outline" onClick={imprimir}>
            IMPRIMIR
          </Button>
        </div>
        {onEditar && (
          <Button variant="outline" block className="val-movil-editar" onClick={onEditar}>
            EDITAR HOJA
          </Button>
        )}

        <section className="val-movil-piezas" aria-labelledby="val-movil-piezas-t">
          <div className="val-movil-piezas-head">
            <span id="val-movil-piezas-t" className="val-movil-piezas-titulo">
              Piezas
            </span>
            <span className="val-movil-conteo">
              {detalles.length} {detalles.length === 1 ? 'PIEZA' : 'PIEZAS'}
            </span>
          </div>
          {bloques.map((b) => (
            <div key={b.accion}>
              <div className="val-movil-bloque">{b.titulo}</div>
              {b.items.map((p, i) => (
                <div key={p.id ?? `${b.accion}-${i}-${p.pieza}`} className="val-movil-pieza">
                  <span className="val-movil-pieza-nombre">
                    {p.pieza}
                    {p.cantidad > 1 && <span className="val-movil-pieza-cant"> × {p.cantidad}</span>}
                  </span>
                  <span className="val-movil-pieza-det">{detalleTexto(p)}</span>
                </div>
              ))}
              {!b.items.length && <div className="val-movil-vacio">{b.vacio}</div>}
            </div>
          ))}
        </section>

        <section className="val-movil-hist" aria-label="Historial">
          <div className="val-movil-conteo">HISTORIAL</div>
          {historial.map((h, i) => (
            <div className="val-hist-row" key={i}>
              <span className="val-movil-hist-fecha">{h.fecha}</span>
              <div className="val-movil-hist-texto">{h.texto}</div>
            </div>
          ))}
        </section>

        {/* La hoja carta solo se usa al imprimir (en pantalla móvil queda oculta) */}
        <div className="val-movil-impresion">
          <HojaValoracionDocumento orden={orden} valoracion={valoracion} />
        </div>

        {dialogos}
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

      <Button className="hvd-print-movil" onClick={imprimir}>
        IMPRIMIR
      </Button>

      {error && (
        <Alert type="error" style={{ marginTop: 14 }}>
          {error}
        </Alert>
      )}

      <div className="val-pdfview-grid">
        <div className="val-doc-card">
          <div className="val-doc-cardhead">
            <span className="grc-panel-title" style={{ fontSize: 15 }}>
              Previsualización · hoja.pdf
            </span>
            <Mono color="var(--sub)">
              {detalles.length} {detalles.length === 1 ? 'PIEZA' : 'PIEZAS'} · 1 PÁGINA
            </Mono>
          </div>
          <div className="val-doc-wrap">
            <HojaValoracionDocumento orden={orden} valoracion={valoracion} />
          </div>
        </div>

        <div className="val-side">
          <Card style={{ padding: 16 }}>
            <div className="grc-panel-title" style={{ fontSize: 15 }}>
              Descargas
            </div>
            <div className="val-side-actions">
              <Button block className="hvd-print-escritorio" onClick={imprimir}>
                IMPRIMIR
              </Button>
              <Button variant="outline" block onClick={descargarPdf}>
                DESCARGAR PDF
              </Button>
              <Button variant="outline" block onClick={descargarZip} disabled={imagenes.length === 0}>
                DESCARGAR ZIP DE FOTOS ({imagenes.length})
              </Button>
              <Button variant="outline" block onClick={onEditar}>
                EDITAR HOJA
              </Button>
              <Button variant="outline" block onClick={() => setVisorAbierto(true)}>
                VER EN PANTALLA COMPLETA
              </Button>
            </div>
          </Card>

          <Card style={{ padding: 16 }}>
            <div className="grc-panel-title" style={{ fontSize: 15 }}>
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
            <Mono color="var(--line)">HISTORIAL</Mono>
            {historial.map((h, i) => (
              <div className="val-hist-row" key={i}>
                <Mono color="var(--line)" style={{ width: 52, flex: '0 0 52px' }}>
                  {h.fecha}
                </Mono>
                <div style={{ fontSize: 12.5, color: 'var(--sub)', lineHeight: 1.4 }}>{h.texto}</div>
              </div>
            ))}
          </Card>
        </div>
      </div>

      {dialogos}
    </div>
  );
}
