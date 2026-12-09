import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button } from '../ui';
import { BottomSheet } from '../mobile';
import SelectorCuando from './SelectorCuando';
import { cuerpoDeForm, formVacio, validarForm } from '../../utils/formCita';
import * as agendaService from '../../services/agendaService';
import * as ordenService from '../../services/ordenService';
import { TIPOS_CITA_LISTA, TIPOS_CITA } from '../../utils/constants';
import { cuandoTexto, fechaCortaDia, motivoTipoNoDisponible, primerDiaHabil } from '../../utils/agenda';
import { fmtOrden, fmtPlaca } from '../../utils/format';

// Modal "Agendar cita". orden: la orden ya escogida (ficha) o null (se busca por placa/cliente).
// calendario/asegurarAnio vienen de useCalendarioAgenda().
export default function AgendarCitaModal({ orden: ordenInicial = null, fechaInicial = '', onClose, onCreada, onVerCita, calendario, asegurarAnio }) {
  const [orden, setOrden] = useState(ordenInicial);
  const [q, setQ] = useState('');
  const [candidatas, setCandidatas] = useState([]);
  const [buscando, setBuscando] = useState(false);
  const [tipo, setTipo] = useState('INGRESO_COTIZAR');
  const [form, setForm] = useState(() => formVacio({ fecha: fechaInicial }));
  const [citasOrden, setCitasOrden] = useState([]);
  const tocada = useRef(false); // si el usuario ya eligió fecha, no se vuelve a proponer
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  // Propone el primer día hábil desde la fecha pedida (o desde hoy) cuando el calendario ya cargó
  useEffect(() => {
    if (tocada.current || !calendario.horario || calendario.horario.length === 0) return;
    const f = primerDiaHabil(fechaInicial, calendario);
    setForm((x) => (x.fecha === f ? x : { ...x, fecha: f }));
  }, [calendario, fechaInicial]);

  const cambiarForm = (f) => {
    if (f.fecha !== form.fecha) tocada.current = true;
    setForm(f);
  };

  // Búsqueda de la orden con debounce
  useEffect(() => {
    if (orden || q.trim().length < 2) {
      setCandidatas([]);
      return undefined;
    }
    let vigente = true;
    setBuscando(true);
    const t = setTimeout(() => {
      ordenService
        .buscarOrdenesActivas(q)
        .then((l) => vigente && setCandidatas(l))
        .catch((e) => vigente && setError(e.message || 'No se pudo buscar la orden.'))
        .finally(() => vigente && setBuscando(false));
    }, 300);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [q, orden]);

  // Citas de la orden: para avisar si ya tiene una programada de ese tipo
  useEffect(() => {
    if (!orden) {
      setCitasOrden([]);
      return undefined;
    }
    let vigente = true;
    agendaService
      .getCitasOrden(orden.id)
      .then((l) => vigente && setCitasOrden(l))
      .catch(() => vigente && setCitasOrden([]));
    return () => {
      vigente = false;
    };
  }, [orden]);

  const duplicada = useMemo(
    () => (orden ? citasOrden.find((c) => c.tipo === tipo && c.estado === 'PROGRAMADA') : null),
    [orden, citasOrden, tipo]
  );
  const noDisponible = motivoTipoNoDisponible(orden, tipo);
  const validez = validarForm(form, calendario);
  const puede = !!orden && !duplicada && !noDisponible && validez.ok && !guardando;

  const guardar = async () => {
    if (!puede) return;
    setGuardando(true);
    setError('');
    try {
      const cita = await agendaService.agendarCita({ idOrden: orden.id, tipo, ...cuerpoDeForm(form) });
      onCreada(cita);
    } catch (e) {
      setError(e.message || 'No se pudo agendar la cita.');
      setGuardando(false);
    }
  };

  return (
    <BottomSheet
      open
      onClose={guardando ? undefined : onClose}
      title="Agendar cita"
      subtitle="Valoración, ingreso a reparación o entrega"
      labelledBy="agendar-title"
      width={500}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={guardando}>CANCELAR</Button>
          <Button onClick={guardar} disabled={!puede}>{guardando ? 'AGENDANDO…' : 'AGENDAR CITA'}</Button>
        </>
      }
    >
      <div className="agenda-label">ORDEN</div>
      {!orden ? (
        <>
          <input
            aria-label="Buscar orden por placa o cliente"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Placa o nombre del cliente"
            autoFocus
          />
          <div className="agenda-orden-lista">
            {candidatas.map((o) => (
              <button key={o.id} type="button" className="agenda-orden-op" onClick={() => setOrden(o)}>
                <span className="agenda-orden-textos">
                  <span className="grc-placa">{fmtPlaca(o.placa)}</span>
                  <span className="agenda-orden-sub">{o.vehiculoTexto} · {o.cliente.nombre}</span>
                </span>
                <span className="grc-mono grc-muted">{fmtOrden(o.numero)}</span>
              </button>
            ))}
          </div>
          <div className="agenda-ayuda" role="status">
            {buscando
              ? 'Buscando…'
              : q.trim().length >= 2 && candidatas.length === 0
              ? 'No hay órdenes activas sin entregar para esa búsqueda. La orden debe existir: si no, créala en Nueva orden.'
              : 'Escribe al menos 2 caracteres. Si la placa tiene varias órdenes activas, escoge una.'}
          </div>
        </>
      ) : (
        <div className="agenda-orden-sel">
          <span className="agenda-orden-textos">
            <span>
              <span className="grc-placa" style={{ fontSize: 18 }}>{fmtPlaca(orden.placa)}</span>{' '}
              <span className="grc-mono grc-muted">{fmtOrden(orden.numero)}</span>
            </span>
            <span className="agenda-orden-sub">{orden.vehiculoTexto} · {orden.cliente.nombre}</span>
          </span>
          {!ordenInicial && (
            <Button variant="ghost" onClick={() => setOrden(null)}>CAMBIAR</Button>
          )}
        </div>
      )}

      <div className="agenda-label" style={{ marginTop: 16 }}>TIPO DE CITA</div>
      <div className="agenda-tipos" role="radiogroup" aria-label="Tipo de cita">
        {TIPOS_CITA_LISTA.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={tipo === t.id}
            className={`agenda-tipo-op${tipo === t.id ? ' is-activo' : ''}`}
            style={{ '--tipo': t.color }}
            onClick={() => {
              setTipo(t.id);
              setForm((f) => ({ ...f, idTecnico: '' }));
            }}
          >
            <span className="agenda-tipo-op-nombre">{t.id === 'INGRESO_REPARACION' ? 'Ingreso' : t.label}</span>
            <span className="agenda-tipo-op-sub">{t.sub}</span>
          </button>
        ))}
      </div>

      {duplicada && (
        <div role="alert" className="agenda-aviso">
          <strong>YA HAY UNA CITA PROGRAMADA</strong>
          La orden {fmtOrden(orden.numero)} ya tiene una cita de {TIPOS_CITA[tipo].obs} para el {fechaCortaDia(duplicada.fecha).toLowerCase()} · {cuandoTexto(duplicada)}. Reagéndala o cancélala antes de agendar otra.
          {onVerCita && (
            <button type="button" className="agenda-enlace" onClick={() => onVerCita(duplicada)}>VER ESA CITA →</button>
          )}
        </div>
      )}
      {!duplicada && noDisponible && <div role="alert" className="agenda-aviso"><strong>NO SE PUEDE AGENDAR</strong>{noDisponible}</div>}

      <SelectorCuando form={form} onChange={cambiarForm} calendario={calendario} asegurarAnio={asegurarAnio} tipo={tipo} idBase="agendar" />

      {error && <Alert type="error" style={{ marginTop: 14 }}>{error}</Alert>}
    </BottomSheet>
  );
}
