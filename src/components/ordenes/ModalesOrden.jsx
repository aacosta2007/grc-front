// Modales de las acciones sobre una orden (lista de Órdenes y ficha): cancelar, cerrar sin entregar,
// abrir garantía y reactivar. Entregar y la observación de taller reutilizan EntregaModal y ObservacionModal.
// Escritorio: modal centrado. Móvil (≤900 px): hoja inferior con las acciones fijas al pie (BottomSheet).
import React, { useEffect, useState } from 'react';
import * as ordenService from '../../services/ordenService';
import * as agendaService from '../../services/agendaService';
import { Alert, Button } from '../ui';
import { BottomSheet } from '../mobile';
import EntregaModal from '../ficha/EntregaModal';
import ObservacionModal from '../ficha/ObservacionModal';
import ModalEditarOrden from './ModalEditarOrden';
import { MOTIVO_ORDEN_MAX, TIPO_OBSERVACION } from '../../utils/constants';
import { fmtFecha, fmtPlaca } from '../../utils/format';
import { MOTIVOS_CIERRE, motivoDeCierre } from '../../utils/ordenes';
import '../../styles/Ordenes.css';

const nOT = (orden) => `OT ${orden.id}`;

// Citas programadas de la orden (el aviso de "también se cancelarán"). Un fallo se ignora: solo es un aviso.
function useCitasProgramadas(idOrden) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let vigente = true;
    Promise.resolve()
      .then(() => agendaService.getCitasOrden(idOrden))
      .then((citas) => {
        if (vigente) setN((citas || []).filter((c) => c.estado === 'PROGRAMADA').length);
      })
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [idOrden]);
  return n;
}

const avisoCitas = (n) =>
  `Esta orden tiene ${n} ${n === 1 ? 'cita programada: también se cancelará' : 'citas programadas: también se cancelarán'}.`;

function CampoMotivo({ id, etiqueta, valor, onChange, placeholder, rows = 4, disabled }) {
  return (
    <div className="ord-campo">
      <div className="ord-campo-cab">
        <label htmlFor={id}>{etiqueta}</label>
        <span className="grc-mono grc-muted" aria-hidden="true">
          {valor.length}/{MOTIVO_ORDEN_MAX}
        </span>
      </div>
      <textarea
        id={id}
        rows={rows}
        maxLength={MOTIVO_ORDEN_MAX}
        placeholder={placeholder}
        value={valor}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

// Estructura común: hoja con pie fijo VOLVER / acción principal. `peligro`: botón de contorno rojo.
function Hoja({ titulo, subtitulo, onClose, guardando, children, textoAccion, textoGuardando, onAccion, deshabilitada, peligro, textoVolver = 'VOLVER', error, labelledBy }) {
  return (
    <BottomSheet
      open
      onClose={guardando ? undefined : onClose}
      title={titulo}
      subtitle={subtitulo}
      labelledBy={labelledBy}
      width={460}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={guardando}>
            {textoVolver}
          </Button>
          <Button variant={peligro ? 'danger' : 'primary'} className={peligro ? 'ord-btn-peligro' : ''} onClick={onAccion} disabled={deshabilitada || guardando}>
            {guardando ? textoGuardando : textoAccion}
          </Button>
        </>
      }
    >
      <div className="ord-modal-cuerpo">
        {children}
        {error && <Alert type="error">{error}</Alert>}
      </div>
    </BottomSheet>
  );
}

function ModalCancelar({ orden, onClose, onHecho }) {
  const citas = useCitasProgramadas(orden.id);
  const [motivo, setMotivo] = useState('');
  const [confirma, setConfirma] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const ok = !!motivo.trim() && confirma;

  const guardar = async () => {
    if (!ok || guardando) return;
    setGuardando(true);
    setError('');
    try {
      await ordenService.cancelarOrden(orden.id, motivo.trim());
      onHecho(`${nOT(orden)} cancelada. La encuentras en Canceladas, donde se puede reactivar.`, { tono: 'info' });
    } catch (e) {
      setError(e.message || 'No se pudo cancelar la orden.');
      setGuardando(false);
    }
  };

  return (
    <Hoja
      titulo={`Cancelar ${nOT(orden)}`}
      subtitulo={`${fmtPlaca(orden.placa)} · ${orden.cliente.nombre}. La orden sale de las listas activas.`}
      onClose={onClose}
      guardando={guardando}
      textoAccion="CANCELAR ORDEN"
      textoGuardando="CANCELANDO…"
      onAccion={guardar}
      deshabilitada={!ok}
      peligro
      error={error}
      labelledBy="ord-cancelar-titulo"
    >
      {citas > 0 && <div className="ord-aviso ord-aviso-naranja">{avisoCitas(citas)}</div>}
      <CampoMotivo
        id="ord-cancelar-motivo"
        etiqueta="MOTIVO DE LA CANCELACIÓN · OBLIGATORIO"
        valor={motivo}
        onChange={setMotivo}
        placeholder="Ej.: la aseguradora no autorizó la reparación"
        disabled={guardando}
      />
      <label className="ord-confirmar" htmlFor="ord-cancelar-confirma">
        <input id="ord-cancelar-confirma" type="checkbox" checked={confirma} disabled={guardando} onChange={(e) => setConfirma(e.target.checked)} />
        <span>
          Confirmo que quiero cancelar la {nOT(orden)}. Se cierra la etapa abierta y la orden sale de las listas activas.
        </span>
      </label>
    </Hoja>
  );
}

function ModalCerrarSinEntregar({ orden, onClose, onHecho }) {
  const citas = useCitasProgramadas(orden.id);
  const [motivo, setMotivo] = useState('');
  const [detalle, setDetalle] = useState('');
  const [confirma, setConfirma] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const detalleMax = Math.max(0, MOTIVO_ORDEN_MAX - (motivo && motivo !== 'Otro' ? motivo.length + 3 : 0));
  const ok = !!motivo && (motivo !== 'Otro' || !!detalle.trim()) && confirma;

  const guardar = async () => {
    if (!ok || guardando) return;
    setGuardando(true);
    setError('');
    try {
      await ordenService.cerrarSinEntregar(orden.id, motivoDeCierre(motivo, detalle));
      onHecho(`${nOT(orden)} cerrada sin entrega · pasó a Cerradas.`, { tono: 'info' });
    } catch (e) {
      setError(e.message || 'No se pudo cerrar la orden.');
      setGuardando(false);
    }
  };

  return (
    <Hoja
      titulo={`Cerrar sin entregar · ${nOT(orden)}`}
      subtitulo={`${fmtPlaca(orden.placa)} · ${orden.cliente.nombre}. La orden termina sin entregar el vehículo reparado y pasa a Cerradas.`}
      onClose={onClose}
      guardando={guardando}
      textoAccion="CERRAR SIN ENTREGAR"
      textoGuardando="CERRANDO…"
      onAccion={guardar}
      deshabilitada={!ok}
      error={error}
      labelledBy="ord-cerrar-titulo"
    >
      {citas > 0 && <div className="ord-aviso ord-aviso-naranja">{avisoCitas(citas)}</div>}
      <div className="ord-campo">
        <div className="ord-campo-cab" id="ord-cerrar-motivos-label">
          <span className="ord-etiqueta">MOTIVO DEL CIERRE · OBLIGATORIO</span>
        </div>
        <div className="ord-chips" role="group" aria-labelledby="ord-cerrar-motivos-label">
          {MOTIVOS_CIERRE.map((m) => (
            <button
              key={m}
              type="button"
              className={`ord-chip-motivo${motivo === m ? ' is-activo' : ''}`}
              aria-pressed={motivo === m}
              disabled={guardando}
              onClick={() => setMotivo(m)}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
      <div className="ord-campo">
        <div className="ord-campo-cab">
          <label htmlFor="ord-cerrar-detalle">{motivo === 'Otro' ? 'DETALLE · OBLIGATORIO' : 'DETALLE · OPCIONAL'}</label>
          <span className="grc-mono grc-muted" aria-hidden="true">
            {detalle.length}/{detalleMax}
          </span>
        </div>
        <textarea
          id="ord-cerrar-detalle"
          rows={3}
          maxLength={detalleMax}
          placeholder="Ej.: la aseguradora retiró el vehículo el 4 de diciembre"
          value={detalle}
          disabled={guardando}
          onChange={(e) => setDetalle(e.target.value)}
        />
      </div>
      {orden.ubicacionActual === 'EN_TALLER' && (
        <div className="ord-aviso">El vehículo figura EN TALLER: al cerrar se marca FUERA DEL TALLER y se cierra la etapa abierta.</div>
      )}
      <label className="ord-confirmar" htmlFor="ord-cerrar-confirma">
        <input id="ord-cerrar-confirma" type="checkbox" checked={confirma} disabled={guardando} onChange={(e) => setConfirma(e.target.checked)} />
        <span>
          Confirmo que la {nOT(orden)} se cierra sin entrega. Ya no se podrá editar ni abrir garantía sobre ella.
        </span>
      </label>
    </Hoja>
  );
}

function ModalGarantia({ orden, onClose, onHecho }) {
  const [motivo, setMotivo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const previas = orden.garantias || [];

  const guardar = async () => {
    if (!motivo.trim() || guardando) return;
    setGuardando(true);
    setError('');
    try {
      const nueva = await ordenService.abrirGarantia(orden.id, motivo.trim());
      onHecho(`OT ${nueva.id} creada como garantía de la ${nOT(orden)}.`, { tono: 'exito', orden: nueva, irAFicha: true });
    } catch (e) {
      setError(e.message || 'No se pudo abrir la garantía.');
      setGuardando(false);
    }
  };

  return (
    <Hoja
      titulo={`Abrir garantía · ${nOT(orden)}`}
      subtitulo={`${fmtPlaca(orden.placa)} · entregada el ${fmtFecha(orden.fechaEntregaReal)}.`}
      onClose={onClose}
      guardando={guardando}
      textoVolver="CANCELAR"
      textoAccion="ABRIR GARANTÍA"
      textoGuardando="CREANDO…"
      onAccion={guardar}
      deshabilitada={!motivo.trim()}
      error={error}
      labelledBy="ord-garantia-titulo"
    >
      {previas.length > 0 && (
        <div className="ord-aviso ord-aviso-naranja">
          Esta orden ya tiene {previas.length === 1 ? 'la garantía' : 'las garantías'} {previas.map((x) => `OT ${x}`).join(', ')}.
        </div>
      )}
      <CampoMotivo
        id="ord-garantia-motivo"
        etiqueta="MOTIVO DE LA GARANTÍA · OBLIGATORIO"
        valor={motivo}
        onChange={setMotivo}
        placeholder="Ej.: desprendimiento de pintura en la puerta trasera izquierda"
        disabled={guardando}
      />
      <div className="ord-aviso">
        Se creará una orden nueva marcada como GARANTÍA de la {nOT(orden)}, con el mismo vehículo ({fmtPlaca(orden.placa)}) y el mismo
        cliente ({orden.cliente.nombre}). La {nOT(orden)} no se modifica.
      </div>
    </Hoja>
  );
}

function ModalReactivar({ orden, onClose, onHecho }) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const guardar = async () => {
    if (guardando) return;
    setGuardando(true);
    setError('');
    try {
      await ordenService.reactivarOrden(orden.id);
      onHecho(`${nOT(orden)} reactivada.`, { tono: 'exito' });
    } catch (e) {
      setError(e.message || 'No se pudo reactivar la orden.');
      setGuardando(false);
    }
  };

  return (
    <Hoja
      titulo={`Reactivar ${nOT(orden)}`}
      subtitulo={`${fmtPlaca(orden.placa)} · ${orden.cliente.nombre}`}
      onClose={onClose}
      guardando={guardando}
      textoAccion="REACTIVAR ORDEN"
      textoGuardando="REACTIVANDO…"
      onAccion={guardar}
      error={error}
      labelledBy="ord-reactivar-titulo"
    >
      <div className="ord-aviso">
        La {nOT(orden)} vuelve a estado ACTIVA y aparecerá en {orden.fechaIngresoReparacion ? 'En taller' : 'Fuera del taller'}. El motivo de
        la cancelación queda en el historial de la orden.
      </div>
      {orden.motivoEstado && <div className="ord-aviso ord-aviso-suave">Motivo de la cancelación: {orden.motivoEstado}</div>}
    </Hoja>
  );
}

// accion: 'editar' | 'cancelar' | 'cerrar' | 'entregar' | 'garantia' | 'observacion' | 'reactivar'
// onHecho(mensaje, { tono, orden?, irAFicha? }): la acción se guardó (el padre recarga y muestra el aviso).
export default function ModalesOrden({ accion, orden, onClose, onHecho }) {
  if (!accion || !orden) return null;
  switch (accion) {
    case 'editar':
      return <ModalEditarOrden orden={orden} onClose={onClose} onHecho={onHecho} />;
    case 'cancelar':
      return <ModalCancelar orden={orden} onClose={onClose} onHecho={onHecho} />;
    case 'cerrar':
      return <ModalCerrarSinEntregar orden={orden} onClose={onClose} onHecho={onHecho} />;
    case 'garantia':
      return <ModalGarantia orden={orden} onClose={onClose} onHecho={onHecho} />;
    case 'reactivar':
      return <ModalReactivar orden={orden} onClose={onClose} onHecho={onHecho} />;
    case 'entregar':
      return (
        <EntregaModal
          orden={orden}
          onClose={onClose}
          onSaved={() => onHecho(`${nOT(orden)} entregada y cerrada · pasó a Cerradas.`, { tono: 'exito' })}
        />
      );
    case 'observacion':
      return (
        <ObservacionModal
          orden={orden}
          tipo={TIPO_OBSERVACION.TALLER}
          entregada={!!orden.fechaEntregaReal}
          onClose={onClose}
          onSaved={() => onHecho(`Observación de taller guardada en la ${nOT(orden)}.`, { tono: 'exito' })}
        />
      );
    default:
      return null;
  }
}
