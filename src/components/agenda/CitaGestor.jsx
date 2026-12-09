// Detalle de una cita y sus acciones (cumplir, reagendar, responsable, no asistió, cancelar).
// Se usa desde la pantalla Agendas y desde la sección "Citas" de la ficha.
// onCambio(cita, mensaje) se llama cuando una acción se guardó; el padre refresca y cierra.
import React, { useEffect, useState } from 'react';
import { Alert, Button, Field } from '../ui';
import { BottomSheet, Switch } from '../mobile';
import AdjuntarFotos from '../AdjuntarFotos';
import useFotosAdjuntas from '../../hooks/useFotosAdjuntas';
import SelectorCuando from './SelectorCuando';
import { cuerpoDeForm, formDeCita, validarForm } from '../../utils/formCita';
import { EstadoTag, TipoTag } from './agendaUi';
import * as agendaService from '../../services/agendaService';
import * as tecnicoService from '../../services/tecnicoService';
import { ESPECIALIDAD_LABEL, MOTIVO_CITA_MAX, MOTIVOS_CANCELACION, NOTA_MAX, TIPOS_CITA } from '../../utils/constants';
import {
  cuandoTexto, diffDiasISO, estadoVisible, fechaHumana, fechaLarga, hoyISO,
} from '../../utils/agenda';
import { fmtFecha, fmtFechaHora, fmtOrden, fmtPlaca } from '../../utils/format';

const resumenCita = (c) => `${fmtPlaca(c.placa)} · ${TIPOS_CITA[c.tipo].label} · ${c.nombreCliente}`;
const cuandoLargo = (c) => `${fechaLarga(c.fecha)} · ${cuandoTexto(c).toLowerCase()}`;

// Ejecuta una acción de guardado con estado de carga y mensaje de error (el 409 del backend tal cual)
function useAccion(onCambio) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const ejecutar = async (fn, mensaje) => {
    setGuardando(true);
    setError('');
    try {
      const cita = await fn();
      onCambio(cita, mensaje);
    } catch (e) {
      setError(e.message || 'No se pudo completar la acción.');
      setGuardando(false);
    }
  };
  return { guardando, error, ejecutar };
}

function Pie({ onVolver, volverLabel = 'VOLVER', onConfirmar, confirmarLabel, deshabilitado, guardando, peligro }) {
  return (
    <>
      <Button variant="outline" onClick={onVolver} disabled={guardando}>{volverLabel}</Button>
      <Button variant={peligro ? 'danger' : 'primary'} onClick={onConfirmar} disabled={deshabilitado || guardando}>
        {guardando ? 'GUARDANDO…' : confirmarLabel}
      </Button>
    </>
  );
}

const Resumen = ({ etiqueta, valor, color }) => (
  <div className="agenda-resumen">
    <span className="grc-mono grc-muted">{etiqueta}</span>
    <span className="agenda-resumen-valor" style={{ color }}>{valor}</span>
  </div>
);

// ───────── Marcar cumplida ─────────
function CumplirModal({ cita, onVolver, onCambio }) {
  const t = TIPOS_CITA[cita.tipo];
  const esEntrega = cita.tipo === 'ENTREGA';
  const [fecha, setFecha] = useState(hoyISO());
  const [nota, setNota] = useState('');
  const [visible, setVisible] = useState(false);
  const adjuntos = useFotosAdjuntas();
  const { guardando, error, ejecutar } = useAccion(onCambio);
  const fotosSinNota = adjuntos.fotos.length > 0 && !nota.trim();
  const fechaFutura = !esEntrega && fecha > hoyISO();
  const invalido = fotosSinNota || adjuntos.procesando || fechaFutura || (!esEntrega && !fecha);

  const texto = esEntrega
    ? `Se registra la entrega del vehículo de la orden ${fmtOrden(cita.idOrden)} y la cita queda cumplida.`
    : `Se registra el ${cita.tipo === 'INGRESO_COTIZAR' ? 'ingreso a valoración' : 'ingreso a reparación'} de la orden ${fmtOrden(cita.idOrden)} y la cita queda cumplida.`;

  return (
    <BottomSheet
      open
      onClose={guardando ? undefined : onVolver}
      title={t.accion}
      subtitle={`${fmtPlaca(cita.placa)} · ${cita.marca} ${cita.modelo} · ${cuandoLargo(cita)}`}
      labelledBy="cumplir-title"
      footer={
        <Pie
          onVolver={onVolver}
          volverLabel="CANCELAR"
          confirmarLabel={t.confirmar}
          deshabilitado={invalido}
          guardando={guardando}
          onConfirmar={() =>
            ejecutar(
              () => agendaService.cumplirCita(cita.idCita, { fecha: esEntrega ? undefined : fecha, nota, visibleCliente: visible, archivos: adjuntos.archivos }),
              t.hecho
            )
          }
        />
      }
    >
      <div className="agenda-texto">{texto}</div>
      {!esEntrega && (
        <Field label={t.fechaLabel} htmlFor="cumplir-fecha" style={{ marginTop: 16 }}>
          <input id="cumplir-fecha" type="date" max={hoyISO()} value={fecha} onChange={(e) => setFecha(e.target.value)} className="agenda-input-mono" />
          <div className="agenda-ayuda">Hoy por defecto. No puede ser una fecha futura.</div>
        </Field>
      )}
      <Field label="NOTA (OPCIONAL)" htmlFor="cumplir-nota" style={{ marginTop: 16 }}>
        <textarea
          id="cumplir-nota"
          rows={3}
          maxLength={NOTA_MAX}
          placeholder="Estado en que llega, documentos, accesorios…"
          value={nota}
          onChange={(e) => setNota(e.target.value)}
        />
      </Field>
      <AdjuntarFotos adjuntos={adjuntos} disabled={guardando} sinNota={!nota.trim()} />
      <div className="ficha-switch-fila">
        <Switch
          id="cumplir-visible"
          checked={visible}
          onChange={setVisible}
          disabled={guardando}
          label="Visible para el cliente"
          descripcion="La nota y las fotos aparecen en su seguimiento."
        />
      </div>
      {error && <Alert type="error" style={{ marginTop: 14 }}>{error}</Alert>}
    </BottomSheet>
  );
}

// ───────── Reagendar ─────────
function ReagendarModal({ cita, onVolver, onCambio, calendario, asegurarAnio }) {
  const [form, setForm] = useState(() => ({ ...formDeCita(cita), fecha: '' }));
  const { guardando, error, ejecutar } = useAccion(onCambio);
  const validez = validarForm(form, calendario);
  return (
    <BottomSheet
      open
      onClose={guardando ? undefined : onVolver}
      title="Reagendar cita"
      subtitle={resumenCita(cita)}
      labelledBy="reagendar-title"
      width={500}
      footer={
        <Pie
          onVolver={onVolver}
          volverLabel="CANCELAR"
          confirmarLabel="REAGENDAR"
          deshabilitado={!validez.ok}
          guardando={guardando}
          onConfirmar={() => ejecutar(() => agendaService.reprogramarCita(cita.idCita, cuerpoDeForm(form)), 'Cita reagendada.')}
        />
      }
    >
      <Resumen
        etiqueta="PROGRAMADA PARA"
        valor={cuandoLargo(cita)}
        color={cita.vencida ? 'var(--red-text)' : undefined}
      />
      <SelectorCuando form={form} onChange={setForm} calendario={calendario} asegurarAnio={asegurarAnio} tipo={cita.tipo} idBase="reagendar" etiquetaFecha="NUEVA FECHA" />
      {error && <Alert type="error" style={{ marginTop: 14 }}>{error}</Alert>}
    </BottomSheet>
  );
}

// ───────── Cancelar ─────────
function CancelarModal({ cita, onVolver, onCambio }) {
  const [rapido, setRapido] = useState('');
  const [detalle, setDetalle] = useState('');
  const [intento, setIntento] = useState(false);
  const { guardando, error, ejecutar } = useAccion(onCambio);
  const d = detalle.trim();
  const motivo = !rapido ? '' : rapido === 'Otro' ? d : rapido + (d ? `: ${d}` : '');
  const errorMotivo = intento && !motivo;

  const confirmar = () => {
    if (!motivo) {
      setIntento(true);
      return;
    }
    ejecutar(() => agendaService.cancelarCita(cita.idCita, motivo.slice(0, MOTIVO_CITA_MAX)), 'Cita cancelada.');
  };

  return (
    <BottomSheet
      open
      onClose={guardando ? undefined : onVolver}
      title="Cancelar cita"
      subtitle={resumenCita(cita)}
      labelledBy="cancelar-title"
      footer={<Pie onVolver={onVolver} confirmarLabel="SÍ, CANCELAR CITA" onConfirmar={confirmar} guardando={guardando} peligro />}
    >
      <Resumen etiqueta="CITA" valor={cuandoLargo(cita)} />
      <div className="agenda-label" style={{ marginTop: 16 }}>MOTIVO · OBLIGATORIO</div>
      <div className="agenda-franjas" role="group" aria-label="Motivo de la cancelación">
        {MOTIVOS_CANCELACION.map((m) => (
          <button key={m} type="button" aria-pressed={rapido === m} className={`agenda-chip${rapido === m ? ' is-activo' : ''}`} onClick={() => setRapido(m)}>
            {m}
          </button>
        ))}
      </div>
      <Field label={rapido === 'Otro' ? 'MOTIVO' : 'DETALLE (OPCIONAL)'} htmlFor="cancelar-detalle" style={{ marginTop: 16 }}>
        <textarea
          id="cancelar-detalle"
          rows={2}
          maxLength={MOTIVO_CITA_MAX - 40}
          placeholder="Escribe el motivo"
          value={detalle}
          onChange={(e) => setDetalle(e.target.value)}
          aria-invalid={errorMotivo}
        />
      </Field>
      {errorMotivo && <div role="alert" className="agenda-ayuda is-error">Indica el motivo de la cancelación.</div>}
      <div className="agenda-ayuda" style={{ marginTop: 12 }}>
        La cita quedará cancelada y el motivo se registrará en las observaciones de la orden. Esta acción no se puede deshacer.
      </div>
      {error && <Alert type="error" style={{ marginTop: 14 }}>{error}</Alert>}
    </BottomSheet>
  );
}

// ───────── No asistió ─────────
function NoAsistioModal({ cita, onVolver, onCambio }) {
  const { guardando, error, ejecutar } = useAccion(onCambio);
  return (
    <BottomSheet
      open
      onClose={guardando ? undefined : onVolver}
      title="No asistió"
      subtitle={`${fmtPlaca(cita.placa)} · ${TIPOS_CITA[cita.tipo].label}`}
      labelledBy="noasistio-title"
      width={440}
      footer={
        <Pie
          onVolver={onVolver}
          confirmarLabel="MARCAR NO ASISTIÓ"
          guardando={guardando}
          onConfirmar={() => ejecutar(() => agendaService.marcarNoAsistio(cita.idCita), 'Cita marcada como «No asistió».')}
        />
      }
    >
      <div className="agenda-texto">
        La cita de {TIPOS_CITA[cita.tipo].obs} de {fmtPlaca(cita.placa)} ({cita.nombreCliente}) del {cuandoLargo(cita)} quedará como «No asistió». Luego puedes agendar una nueva desde la ficha o desde Agendas.
      </div>
      {error && <Alert type="error" style={{ marginTop: 14 }}>{error}</Alert>}
    </BottomSheet>
  );
}

// ───────── Responsable ─────────
function ResponsableModal({ cita, onVolver, onCambio }) {
  const t = TIPOS_CITA[cita.tipo];
  const [tecnicos, setTecnicos] = useState([]);
  const [carga, setCarga] = useState({});
  const [sel, setSel] = useState(cita.idTecnico ? String(cita.idTecnico) : '');
  const { guardando, error, ejecutar } = useAccion(onCambio);

  useEffect(() => {
    let vigente = true;
    tecnicoService.getTecnicosPorEspecialidad(t.especialidad).then((l) => vigente && setTecnicos(l)).catch(() => {});
    // Carga del día: citas programadas de cada técnico ese día (sin contar esta)
    agendaService
      .getAgenda({ desde: cita.fecha, hasta: cita.fecha })
      .then((r) => {
        if (!vigente) return;
        const n = {};
        r.dias.forEach((d) => d.citas.forEach((c) => {
          if (c.idCita !== cita.idCita && c.estado === 'PROGRAMADA' && c.idTecnico) n[c.idTecnico] = (n[c.idTecnico] || 0) + 1;
        }));
        setCarga(n);
      })
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [t.especialidad, cita.fecha, cita.idCita]);

  const filas = [{ id: '', nombre: 'Sin asignar', sub: 'LA CITA QUEDA SIN RESPONSABLE' }, ...tecnicos.map((x) => ({ id: String(x.id), nombre: x.nombre, sub: (ESPECIALIDAD_LABEL[x.especialidad] || '').toUpperCase(), n: carga[x.id] || 0 }))];

  return (
    <BottomSheet
      open
      onClose={guardando ? undefined : onVolver}
      title={cita.idTecnico ? 'Cambiar responsable' : 'Asignar responsable'}
      subtitle={resumenCita(cita)}
      labelledBy="responsable-title"
      footer={
        <Pie
          onVolver={onVolver}
          confirmarLabel="GUARDAR"
          guardando={guardando}
          onConfirmar={() =>
            ejecutar(() => agendaService.asignarResponsable(cita.idCita, sel ? Number(sel) : null), sel ? 'Responsable asignado.' : 'Cita sin responsable.')
          }
        />
      }
    >
      <Resumen etiqueta="CITA" valor={cuandoLargo(cita)} />
      <div className="agenda-label" style={{ marginTop: 16 }}>RESPONSABLE · {ESPECIALIDAD_LABEL[t.especialidad].toUpperCase()}</div>
      <div role="radiogroup" aria-label="Responsable de la cita" className="agenda-radios">
        {filas.map((f) => (
          <button key={f.id || 'ninguno'} type="button" role="radio" aria-checked={sel === f.id} className="agenda-radio" onClick={() => setSel(f.id)}>
            <span className={`agenda-radio-aro${sel === f.id ? ' is-on' : ''}`} aria-hidden="true"><span /></span>
            <span className="agenda-radio-textos">
              <span className="agenda-radio-nombre">{f.nombre}</span>
              <span className="grc-mono grc-muted">{f.sub}</span>
            </span>
            {f.id && <span className="grc-mono" style={{ color: f.n >= 3 ? 'var(--red-text)' : 'var(--muted)' }}>{f.n} {f.n === 1 ? 'CITA' : 'CITAS'} ESE DÍA</span>}
          </button>
        ))}
      </div>
      {tecnicos.length === 0 && <div className="agenda-ayuda">No hay técnicos activos con esta especialidad.</div>}
      {error && <Alert type="error" style={{ marginTop: 14 }}>{error}</Alert>}
    </BottomSheet>
  );
}

// ───────── Detalle ─────────
function DetalleModal({ cita, onClose, onAccion, onVerOrden }) {
  const t = TIPOS_CITA[cita.tipo];
  const programada = cita.estado === 'PROGRAMADA';
  const hoy = hoyISO();
  const noAsisteOff = cita.fecha > hoy;
  const dias = diffDiasISO(cita.fecha, hoy);
  const filas = [
    ['Fecha', fechaHumana(cita.fecha)],
    [cita.hora ? 'Hora' : 'Franja', cuandoTexto(cita)],
    ['Responsable', cita.nombreTecnico || 'Sin asignar'],
    ['Cliente', cita.nombreCliente],
    ['Celular', cita.celularCliente || '—'],
    ['Documento', cita.documentoCliente ? `CC ${cita.documentoCliente}` : '—'],
    ...(cita.nota ? [['Nota', cita.nota]] : []),
    ...(cita.motivoCancelacion ? [['Motivo', cita.motivoCancelacion]] : []),
    ['Agendó', `${cita.usuarioCreador} · ${fmtFecha(cita.createAt)}`],
    ...(cita.usuarioCierre ? [['Cerró', `${cita.usuarioCierre} · ${fmtFechaHora(cita.cerradaAt)}`]] : []),
  ];
  return (
    <BottomSheet
      open
      onClose={onClose}
      title="Detalle de la cita"
      subtitle={`Agendada por ${cita.usuarioCreador} el ${fmtFecha(cita.createAt)}`}
      labelledBy="detalle-cita-title"
      width={500}
    >
      <div className="agenda-tags">
        <TipoTag tipo={cita.tipo} />
        <EstadoTag cita={cita} />
      </div>
      <div className="agenda-detalle-placa">
        <span className="grc-placa">{fmtPlaca(cita.placa)}</span>
        <span className="grc-mono grc-sub">{fmtOrden(cita.idOrden)}</span>
      </div>
      <div className="agenda-detalle-vehiculo">{cita.marca} {cita.modelo}</div>
      {estadoVisible(cita) === 'VENCIDA' && (
        <div role="alert" className="agenda-aviso">
          <strong>CITA VENCIDA · HACE {dias} {dias === 1 ? 'DÍA' : 'DÍAS'}</strong>
          Era para el {fechaLarga(cita.fecha)}. Regístrala como cumplida si el cliente vino, reagéndala o márcala como no asistió.
        </div>
      )}
      <dl className="agenda-kv">
        {filas.map(([k, v]) => (
          <div key={k} className="agenda-kv-fila">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {programada && (
        <div className="agenda-acciones">
          <Button block onClick={() => onAccion('cumplir')} className="agenda-accion-principal">✓ {t.accion}</Button>
          <div className="agenda-acciones-grid">
            <Button variant="outline" onClick={() => onAccion('responsable')}>{cita.idTecnico ? 'CAMBIAR RESPONSABLE' : 'ASIGNAR RESPONSABLE'}</Button>
            <Button variant="outline" onClick={() => onAccion('reagendar')}>REAGENDAR</Button>
            <Button variant="outline" onClick={() => onAccion('noasistio')} disabled={noAsisteOff}>NO ASISTIÓ</Button>
            <Button variant="danger" onClick={() => onAccion('cancelar')}>CANCELAR</Button>
          </div>
          {noAsisteOff && <div className="agenda-ayuda">«No asistió» se habilita desde el día de la cita.</div>}
        </div>
      )}
      {onVerOrden && (
        <button type="button" className="agenda-enlace agenda-enlace--orden" onClick={() => onVerOrden(cita)}>
          VER ORDEN {fmtOrden(cita.idOrden)} →
        </button>
      )}
    </BottomSheet>
  );
}

// cita: la cita abierta (CitaResponseDto). onCerrar: cierra todo. onVerOrden: opcional (se oculta en la ficha).
export default function CitaGestor({ cita, onCerrar, onCambio, onVerOrden, calendario, asegurarAnio }) {
  const [vista, setVista] = useState('detalle');
  const volver = () => setVista('detalle');
  const props = { cita, onVolver: volver, onCambio };
  if (vista === 'cumplir') return <CumplirModal {...props} />;
  if (vista === 'reagendar') return <ReagendarModal {...props} calendario={calendario} asegurarAnio={asegurarAnio} />;
  if (vista === 'cancelar') return <CancelarModal {...props} />;
  if (vista === 'noasistio') return <NoAsistioModal {...props} />;
  if (vista === 'responsable') return <ResponsableModal {...props} />;
  return <DetalleModal cita={cita} onClose={onCerrar} onAccion={setVista} onVerOrden={onVerOrden} />;
}
