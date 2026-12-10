import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as observacionService from '../../services/observacionService';
import { Alert, Button, Spinner, EmptyState } from '../ui';
import { ActionBar, BottomSheet, FilterChips, SkeletonCard, Switch, useToast } from '../mobile';
import AdjuntarFotos from '../AdjuntarFotos';
import useFotosAdjuntas from '../../hooks/useFotosAdjuntas';
import { useEsMovil } from '../../hooks/useMediaQuery';
import { fmtFechaHora } from '../../utils/format';
import { IconoCalendario } from '../agenda/agendaUi';
import {
  ESTADO_ORDEN,
  ETAPA_ENTREGADO_ID,
  NOTA_MAX,
  TIPO_OBSERVACION,
  TIPO_OBSERVACION_LABEL,
  TIPOS_CITA,
  getEtapa,
} from '../../utils/constants';

// Opciones del selector que no son etapas (se envían con idEtapa = null)
const OPCION_COTIZAR = 'cotizar';
const OPCION_TALLER = 'taller';
const OPCION_ENTREGA = 'entrega';
const OPCION_NOTA_TALLER = 'nota-taller'; // observación de taller (TipoObservacion.TALLER)
const valorEtapa = (idEtapa) => `etapa-${idEtapa}`;

// Imagen de una observación ya guardada: se descarga con token y se muestra con object URL.
function ImagenAdjunta({ imagen }) {
  // En modo mock la imagen ya viene como data-URL
  const esDataUrl = !!imagen.url && imagen.url.startsWith('data:');
  const [url, setUrl] = useState(esDataUrl ? imagen.url : '');
  useEffect(() => {
    if (esDataUrl) return undefined;
    let activo = true;
    let objectUrl;
    observacionService
      .getImagenBlob(imagen.id)
      .then((blob) => {
        if (!activo) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {});
    return () => {
      activo = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [imagen.id, esDataUrl]);
  if (!url) return null;
  return <img src={url} alt={imagen.nombre || 'Foto adjunta'} className="ficha-obs-thumb" />;
}

// Marca "Agenda" de las observaciones que crea el sistema al agendar, mover o cerrar una cita.
// El tipo de cita viene en la observación (tipoCita).
function MarcaAgenda({ tipoCita }) {
  const t = TIPOS_CITA[tipoCita];
  return (
    <span className="ficha-obs-agenda" style={t ? { '--tipo': t.color } : undefined}>
      <IconoCalendario />
      AGENDA
      {t && <span className="ficha-obs-agenda-tipo">· {t.corto}</span>}
    </span>
  );
}

// Una observación del historial (mismo markup en escritorio y móvil; el CSS la adapta).
function ObservacionItem({ o }) {
  return (
    <div className="ficha-obs-item">
      <div className="ficha-obs-cabecera">
        <span className="ficha-obs-autor">{o.autor}</span>
        <span className="grc-mono grc-muted">{fmtFechaHora(o.fecha)}</span>
        {o.tipo === TIPO_OBSERVACION.AGENDA ? <MarcaAgenda tipoCita={o.tipoCita} /> : <span className="ficha-obs-etapa">{o.etapa}</span>}
        {o.visibleCliente && <span className="ficha-obs-badge">ENVIADA AL CLIENTE</span>}
      </div>
      <div className="ficha-obs-texto">{o.texto}</div>
      {o.imagenes && o.imagenes.length > 0 ? (
        <div className="ficha-obs-fotos">
          <div className="ficha-obs-thumbs">
            {o.imagenes.map((img) => (
              <ImagenAdjunta key={img.id} imagen={img} />
            ))}
          </div>
          <span className="grc-mono grc-muted">
            {o.imagenes.length} {o.imagenes.length === 1 ? 'FOTO ADJUNTA' : 'FOTOS ADJUNTAS'}
          </span>
        </div>
      ) : (
        <div className="grc-mono grc-muted" style={{ marginTop: 8 }}>SIN FOTOS</div>
      )}
    </div>
  );
}

// HU-25 · Timeline de observaciones de la orden + formulario para registrar una nueva.
// Móvil (≤900 px): historial a ancho completo y el formulario en una hoja inferior ("NUEVA OBSERVACIÓN").
export default function TabObservaciones({ orden }) {
  const esMovil = useEsMovil();
  const toast = useToast();
  const [hojaAbierta, setHojaAbierta] = useState(false);
  const textoRef = useRef(null);
  const [observaciones, setObservaciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  // Entregada = CERRADA con fecha de entrega real. Una orden cerrada o cancelada no cambia de ubicación.
  const entregada = !!orden.fechaEntregaReal;
  const activa = orden.estado === ESTADO_ORDEN.ACTIVA;
  const cancelada = orden.estado === ESTADO_ORDEN.CANCELADA;
  const sinUbicacion = entregada || !activa;
  const etapasOpciones = (orden.etapasVisitadas || [])
    .filter((id) => id !== ETAPA_ENTREGADO_ID)
    .map((id) => getEtapa(id))
    .filter(Boolean)
    .sort((a, b) => a.orden - b.orden);

  // En orden cronológico: ingresos, etapas visitadas y entrega; la observación de taller siempre al final.
  // En una orden CERRADA solo caben la de taller y la de entrega; en una CANCELADA, ninguna.
  const opciones = cancelada ? [] : [
    ...(activa && orden.fechaIngresoCotizar
      ? [{ value: OPCION_COTIZAR, label: TIPO_OBSERVACION_LABEL.INGRESO_COTIZAR, tipo: TIPO_OBSERVACION.INGRESO_COTIZAR, idEtapa: null }]
      : []),
    ...(activa && orden.fechaIngresoReparacion
      ? [{ value: OPCION_TALLER, label: TIPO_OBSERVACION_LABEL.INGRESO_TALLER, tipo: TIPO_OBSERVACION.INGRESO_TALLER, idEtapa: null }]
      : []),
    ...(activa ? etapasOpciones : []).map((et) => ({ value: valorEtapa(et.id), label: et.nombre, tipo: TIPO_OBSERVACION.ETAPA, idEtapa: et.id })),
    ...(entregada ? [{ value: OPCION_ENTREGA, label: TIPO_OBSERVACION_LABEL.ENTREGA, tipo: TIPO_OBSERVACION.ENTREGA, idEtapa: null }] : []),
    { value: OPCION_NOTA_TALLER, label: 'Observación de taller', tipo: TIPO_OBSERVACION.TALLER, idEtapa: null },
  ];
  const hayOpciones = opciones.length > 0;

  // Por defecto: "Entrega" si está entregada; si no, la etapa actual; si no hay fecha ni etapa, la de taller
  const valorPorDefecto = entregada
    ? OPCION_ENTREGA
    : opciones.some((op) => op.value === valorEtapa(orden.idEtapaActual))
    ? valorEtapa(orden.idEtapaActual)
    : hayOpciones
    ? opciones[opciones.length > 1 ? opciones.length - 2 : 0].value
    : '';
  const [seleccion, setSeleccion] = useState('');
  // Si la orden cambia (p. ej. se registra una fecha) y la selección ya no existe, vuelve al valor por defecto
  const valor = opciones.some((op) => op.value === seleccion) ? seleccion : valorPorDefecto;
  const opcion = opciones.find((op) => op.value === valor) || null;

  const [texto, setTexto] = useState('');
  const adjuntos = useFotosAdjuntas();
  const [notificar, setNotificar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState('');
  const fotosSinNota = adjuntos.fotos.length > 0 && !texto.trim();

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const data = await observacionService.getObservaciones(orden.id);
      setObservaciones(data);
    } catch (e) {
      setError(e.message || 'No se pudieron cargar las observaciones.');
    } finally {
      setCargando(false);
    }
  }, [orden.id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // Nota y fotos en una sola petición: si falla no se guarda nada y se conservan texto y fotos para reintentar.
  // Devuelve true si se guardó (en móvil cierra la hoja y muestra el toast)
  const guardar = async (e) => {
    if (e) e.preventDefault();
    if (!opcion || guardando || adjuntos.procesando) return false;
    if (!texto.trim()) {
      setErrorForm(fotosSinNota ? 'Para adjuntar fotos escribe una nota.' : 'Escribe el texto de la observación.');
      return false;
    }
    let ok = false;
    setGuardando(true);
    setErrorForm('');
    try {
      await observacionService.crearObservacion({
        idOrden: orden.id,
        tipo: opcion.tipo,
        idEtapa: opcion.idEtapa,
        entregada: sinUbicacion,
        texto: texto.trim(),
        notificar,
        archivos: adjuntos.archivos,
      });
      setTexto('');
      adjuntos.limpiar();
      setNotificar(false);
      ok = true;
      await cargar();
    } catch (err) {
      setErrorForm(err.message || 'No se pudo guardar la observación.');
    } finally {
      setGuardando(false);
    }
    return ok;
  };

  if (esMovil) {
    const cerrarHoja = () => {
      if (guardando) return;
      setHojaAbierta(false);
      setErrorForm('');
    };
    const guardarDesdeHoja = async () => {
      if (await guardar()) {
        setHojaAbierta(false);
        toast.mostrar('Observación guardada.', { tipo: 'exito' });
      }
    };
    return (
      <div className="ficha-obs-movil">
        {cargando && <SkeletonCard lineas={4} label="Cargando observaciones…" />}
        {error && <Alert type="error">{error}</Alert>}
        {!cargando && !error && observaciones.length === 0 && (
          <div className="ficha-m-vacio">Esta orden aún no tiene observaciones.</div>
        )}
        {!cargando && observaciones.length > 0 && (
          <div className="ficha-obs-lista">
            {observaciones.map((o) => (
              <ObservacionItem key={o.id} o={o} />
            ))}
          </div>
        )}

        <ActionBar>
          <Button variant="primary" onClick={() => setHojaAbierta(true)}>
            NUEVA OBSERVACIÓN
          </Button>
        </ActionBar>

        <BottomSheet
          open={hojaAbierta}
          onClose={guardando ? undefined : cerrarHoja}
          title="Nueva observación"
          subtitle={`${orden.placa} · ${orden.vehiculoTexto}`}
          labelledBy="ficha-obs-hoja-title"
          footer={
            <>
              <Button variant="outline" onClick={cerrarHoja} disabled={guardando}>
                CANCELAR
              </Button>
              <Button
                variant="primary"
                onClick={guardarDesdeHoja}
                disabled={!hayOpciones || guardando || adjuntos.procesando || fotosSinNota || !texto.trim()}
              >
                {guardando ? 'GUARDANDO…' : 'GUARDAR'}
              </Button>
            </>
          }
        >
          {!hayOpciones && (
            <Alert type="info">
              Una orden cancelada no admite observaciones. Reactívala para volver a escribir.
            </Alert>
          )}
          {hayOpciones && (
            <>
              <div className="ficha-m-campo-label" id="ficha-obs-etapa-label">
                ETAPA
              </div>
              <FilterChips
                ariaLabel="Etapa de la observación"
                opciones={opciones.map((op) => ({ id: op.value, label: op.label }))}
                valor={valor}
                onChange={setSeleccion}
              />
              <label htmlFor="obs-texto-movil" className="ficha-m-campo-label" style={{ marginTop: 16 }}>
                OBSERVACIÓN
              </label>
              <textarea
                id="obs-texto-movil"
                rows={4}
                maxLength={NOTA_MAX}
                placeholder="Detalle para el cliente o para el taller"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
              />
              <div className="ficha-contador grc-mono grc-muted">
                {texto.length}/{NOTA_MAX}
              </div>
              <AdjuntarFotos adjuntos={adjuntos} disabled={guardando} sinNota={!texto.trim()} />
              <div className="ficha-switch-fila">
                <Switch
                  id="obs-notificar-movil"
                  checked={notificar}
                  onChange={setNotificar}
                  disabled={guardando}
                  label="Notificar al cliente por WhatsApp"
                />
              </div>
            </>
          )}
          {errorForm && <Alert type="error">{errorForm}</Alert>}
        </BottomSheet>
      </div>
    );
  }

  return (
    <div className="ficha-obs-grid">
      <div className="grc-card">
        <div className="grc-card-header">
          <span className="grc-panel-title">Timeline de observaciones</span>
        </div>
        {cargando && <Spinner label="CARGANDO" />}
        {error && <Alert type="error">{error}</Alert>}
        {!cargando && !error && observaciones.length === 0 && (
          <EmptyState
            enTarjeta
            icon="nota"
            titulo="Sin observaciones"
            texto={
              hayOpciones
                ? 'Registra novedades del taller o mensajes para el cliente. Cada observación queda en esta línea de tiempo con su etapa y sus fotos.'
                : 'Una orden cancelada no admite observaciones. Reactívala para volver a escribir.'
            }
            accion={hayOpciones ? { label: 'ESCRIBIR LA PRIMERA →', onClick: () => textoRef.current?.focus() } : undefined}
          />
        )}
        {!cargando &&
          observaciones.map((o) => <ObservacionItem key={o.id} o={o} />)}
      </div>

      <form className="grc-card ficha-obs-form" onSubmit={guardar}>
        <div className="ficha-obs-form-header grc-panel-title">Nueva observación</div>

        {!hayOpciones && (
          <Alert type="info">
            Una orden cancelada no admite observaciones. Reactívala para volver a escribir.
          </Alert>
        )}

        <div>
          <label htmlFor="obs-etapa">ETAPA</label>
          <select id="obs-etapa" value={valor} onChange={(e) => setSeleccion(e.target.value)} disabled={!hayOpciones}>
            {opciones.map((op) => (
              <option key={op.value} value={op.value}>
                {op.label}
              </option>
            ))}
          </select>
        </div>

        <div style={{ marginTop: 13 }}>
          <label htmlFor="obs-texto">OBSERVACIÓN</label>
          <textarea
            id="obs-texto"
            ref={textoRef}
            rows={4}
            maxLength={NOTA_MAX}
            placeholder="Detalle para el cliente o para el taller"
            style={{ resize: 'vertical' }}
            value={texto}
            disabled={!hayOpciones}
            onChange={(e) => setTexto(e.target.value)}
          />
        </div>

        <AdjuntarFotos adjuntos={adjuntos} disabled={!hayOpciones || guardando} sinNota={!texto.trim()} />

        <label className="ficha-checkbox">
          <input
            type="checkbox"
            checked={notificar}
            disabled={!hayOpciones}
            onChange={(e) => setNotificar(e.target.checked)}
          />
          <span>Notificar al cliente por WhatsApp</span>
        </label>

        {errorForm && <Alert type="error">{errorForm}</Alert>}

        <Button type="submit" block disabled={!hayOpciones || guardando || adjuntos.procesando || fotosSinNota} style={{ marginTop: 14 }}>
          {guardando ? 'GUARDANDO…' : 'GUARDAR OBSERVACIÓN'}
        </Button>
      </form>
    </div>
  );
}
