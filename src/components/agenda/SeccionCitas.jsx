// Sección "Citas" de la ficha de la orden (pestaña Información): citas de la orden y acceso a agendar.
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Spinner } from '../ui';
import { useToast } from '../mobile';
import { EstadoTag } from './agendaUi';
import CitaGestor from './CitaGestor';
import AgendarCitaModal from './AgendarCitaModal';
import useCalendarioAgenda from '../../hooks/useCalendarioAgenda';
import * as agendaService from '../../services/agendaService';
import { TIPOS_CITA } from '../../utils/constants';
import { cuandoTexto, estadoVisible, fechaHumana } from '../../utils/agenda';
import { fmtFechaCorta } from '../../utils/format';

const pie = (c) =>
  [
    c.nombreTecnico ? `Responsable: ${c.nombreTecnico}` : 'Sin responsable',
    c.nota,
    c.motivoCancelacion ? `Motivo: ${c.motivoCancelacion}` : '',
    `Agendó ${c.usuarioCreador} · ${fmtFechaCorta(c.createAt)}`,
  ].filter(Boolean).join(' · ');

// orden: vista de orden. irATab: para "ver registro en observaciones". onCambio: refresca la ficha.
export default function SeccionCitas({ orden, irATab, onCambio }) {
  const toast = useToast();
  const { calendario, asegurarAnio } = useCalendarioAgenda();
  const [citas, setCitas] = useState(null);
  const [error, setError] = useState('');
  const [abierta, setAbierta] = useState(null);
  const [agendando, setAgendando] = useState(false);
  const entregada = !!orden.fechaEntregaReal || (!!orden.estado && orden.estado !== 'ACTIVA'); // cerrada o cancelada: no se agenda

  const cargar = useCallback(async () => {
    try {
      setCitas(await agendaService.getCitasOrden(orden.id));
      setError('');
    } catch (e) {
      setError(e.message || 'No se pudieron cargar las citas.');
    }
  }, [orden.id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const alCambiar = async (cita, mensaje) => {
    setAbierta(null);
    setAgendando(false);
    if (mensaje) toast.mostrar(mensaje, { tipo: 'exito' });
    await cargar();
    if (onCambio) onCambio(); // una cita cumplida marca la fecha de la orden
  };

  const programadas = (citas || []).filter((c) => c.estado === 'PROGRAMADA').length;
  const resumen = citas ? `${citas.length} ${citas.length === 1 ? 'CITA' : 'CITAS'} · ${programadas} ${programadas === 1 ? 'PROGRAMADA' : 'PROGRAMADAS'}` : '';

  return (
    <section className="grc-card agenda-ficha" aria-labelledby="ficha-citas-titulo">
      <div className="agenda-ficha-cab">
        <div className="agenda-ficha-titulo">
          <h3 id="ficha-citas-titulo" className="grc-panel-title" style={{ margin: 0 }}>Citas</h3>
          <span className="grc-mono grc-muted">{resumen}</span>
        </div>
        <div className="agenda-ficha-acciones">
          {irATab && (
            <button type="button" className="agenda-enlace" onClick={() => irATab('obs')}>VER REGISTRO EN OBSERVACIONES →</button>
          )}
          {!entregada && (
            <button type="button" className="grc-btn grc-btn-primary grc-btn-sm" onClick={() => setAgendando(true)}>+ AGENDAR</button>
          )}
        </div>
      </div>
      {!citas && !error && <Spinner label="CARGANDO CITAS" />}
      {error && <Alert type="error" style={{ margin: 14 }}>{error}</Alert>}
      {citas && citas.length === 0 && <div className="grc-mono grc-muted agenda-ficha-vacio">ESTA ORDEN AÚN NO TIENE CITAS.</div>}
      {citas && citas.length > 0 && (
        <ul className="agenda-ficha-lista" aria-label="Citas de la orden">
          {citas.map((c) => {
            const t = TIPOS_CITA[c.tipo];
            const apagada = c.estado === 'CANCELADA' || c.estado === 'NO_ASISTIO';
            return (
              <li key={c.idCita}>
                <button
                  type="button"
                  className={`agenda-ficha-fila${apagada ? ' is-apagada' : ''}`}
                  style={{ '--tipo': t.color }}
                  aria-label={`Cita de ${t.obs}, ${fechaHumana(c.fecha)}, ${estadoVisible(c)}`}
                  onClick={() => setAbierta(c)}
                >
                  <span className="agenda-ficha-barra" aria-hidden="true" />
                  <span className="agenda-ficha-tipo">{t.label}</span>
                  <span className="agenda-ficha-textos">
                    <span className="agenda-ficha-fecha">{fechaHumana(c.fecha)} · {cuandoTexto(c).toUpperCase()}</span>
                    <span className="agenda-ficha-pie">{pie(c)}</span>
                  </span>
                  <EstadoTag cita={c} />
                  <span aria-hidden="true" className="agenda-ficha-flecha">›</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {abierta && (
        <CitaGestor cita={abierta} onCerrar={() => setAbierta(null)} onCambio={alCambiar} calendario={calendario} asegurarAnio={asegurarAnio} />
      )}
      {agendando && (
        <AgendarCitaModal
          orden={orden}
          onClose={() => setAgendando(false)}
          onCreada={(c) => alCambiar(c, 'Cita agendada.')}
          onVerCita={(c) => {
            setAgendando(false);
            setAbierta(c);
          }}
          calendario={calendario}
          asegurarAnio={asegurarAnio}
        />
      )}
    </section>
  );
}
