// Piezas visuales compartidas de Agendas: tarjeta de cita, etiquetas de tipo y estado.
import React from 'react';
import { ESTADOS_CITA, TIPOS_CITA } from '../../utils/constants';
import { cuandoTexto, estadoVisible, nombreCorto } from '../../utils/agenda';
import { fmtPlaca } from '../../utils/format';
import '../../styles/Agendas.css';

export const IconoPersona = ({ size = 11 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
);

export const IconoCalendario = ({ size = 11 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4" />
    <path d="M8 2v4" />
    <path d="M3 10h18" />
  </svg>
);

const IconoCheck = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

// Chip redondeado con el estado (VENCIDA si está programada y ya pasó)
export function EstadoTag({ cita }) {
  const e = ESTADOS_CITA[estadoVisible(cita)];
  return (
    <span className="agenda-estado" style={{ color: e.color, borderColor: e.color }}>
      {e.label}
    </span>
  );
}

export function TipoTag({ tipo }) {
  const t = TIPOS_CITA[tipo];
  return (
    <span className="agenda-tipo-tag" style={{ color: t.color, borderColor: t.color }}>
      <span className="agenda-tipo-cuadro" style={{ background: t.color }} aria-hidden="true" />
      {t.label}
    </span>
  );
}

// Tarjeta de cita. variante 'compacta' = columna del día (escritorio); 'lista' = móvil (hora a la izquierda).
export function CitaTarjeta({ cita, variante = 'compacta', resaltada = false, onAbrir }) {
  const t = TIPOS_CITA[cita.tipo];
  const visible = estadoVisible(cita);
  const e = ESTADOS_CITA[visible];
  const muestraEstado = visible !== 'PROGRAMADA';
  const clases = [
    'agenda-card',
    `agenda-card--${variante}`,
    visible === 'VENCIDA' ? 'is-vencida' : '',
    cita.estado === 'CANCELADA' || cita.estado === 'NO_ASISTIO' ? 'is-apagada' : '',
    cita.estado === 'CANCELADA' ? 'is-cancelada' : '',
    resaltada ? 'is-resaltada' : '',
  ].filter(Boolean).join(' ');
  const responsable = cita.nombreTecnico ? (variante === 'lista' ? cita.nombreTecnico : nombreCorto(cita.nombreTecnico)) : 'SIN ASIGNAR';
  const etiqueta = `${t.label} ${fmtPlaca(cita.placa)}, ${cuandoTexto(cita)}, ${e.label}`;
  return (
    <button type="button" className={clases} style={{ '--tipo': t.color }} data-cita={cita.idCita} aria-label={etiqueta} onClick={() => onAbrir(cita)}>
      {variante === 'lista' && cita.hora && <span className="agenda-card-hora-col">{cita.hora}</span>}
      <span className="agenda-card-cuerpo">
        <span className="agenda-card-fila">
          {variante === 'compacta' ? <span className="agenda-card-hora">{cita.hora || ''}</span> : <span className="agenda-card-placa">{fmtPlaca(cita.placa)}</span>}
          <span className="agenda-card-tipo">{t.corto}</span>
        </span>
        {variante === 'compacta' && <span className="agenda-card-placa">{fmtPlaca(cita.placa)}</span>}
        <span className="agenda-card-vehiculo">
          {variante === 'lista' ? `${cita.marca} ${cita.modelo} · ${cita.nombreCliente}` : `${cita.marca} ${cita.modelo}`}
        </span>
        {variante === 'compacta' && <span className="agenda-card-cliente">{cita.nombreCliente}</span>}
        <span className={`agenda-card-resp${cita.nombreTecnico ? '' : ' is-vacio'}`}>
          <IconoPersona />
          {cita.nombreTecnico ? responsable : 'SIN ASIGNAR'}
        </span>
        {muestraEstado && (
          <span className="agenda-card-estado" style={{ color: e.color }}>
            {cita.estado === 'CUMPLIDA' && <IconoCheck />}
            {visible === 'VENCIDA' && <span className="agenda-punto-rojo" aria-hidden="true" />}
            {e.label}
          </span>
        )}
      </span>
    </button>
  );
}
