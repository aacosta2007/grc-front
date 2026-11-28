import React from 'react';
import { BottomSheet } from '../mobile';
import { ESPECIALIDAD_LABEL, ETAPAS_REPARACION } from '../../utils/constants';

// Valor que recibe onElegir cuando el destino es la entrega
const DESTINO_ENTREGA = 'entrega';

const IconCandado = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <rect x="3" y="11" width="18" height="11" rx="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const IconChevron = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="m9 18 6-6-6-6" />
  </svg>
);

// Hoja "Mover ABC123": lista de destinos (etapas sin visitar + Entregado). Las visitadas quedan
// bloqueadas con candado y "Ya visitada · bloqueada" (HU-19). onElegir(etapa | 'entrega').
export default function DestinoEtapaSheet({ open, orden, onClose, onElegir }) {
  const visitadas = orden.etapasVisitadas || [];
  const destinos = [
    ...ETAPAS_REPARACION.map((et) => {
      const actual = et.id === orden.idEtapaActual;
      const bloqueada = actual || visitadas.includes(et.id);
      const nota = actual
        ? 'ETAPA ACTUAL'
        : bloqueada
        ? 'YA VISITADA · BLOQUEADA'
        : et.especialidad
        ? `TÉCNICO ${ESPECIALIDAD_LABEL[et.especialidad].toUpperCase()}`
        : 'NO PIDE TÉCNICO';
      return { key: et.id, nombre: et.nombre, nota, bloqueada, valor: et };
    }),
    { key: DESTINO_ENTREGA, nombre: 'Entregado', nota: 'SALE DEL TALLER', bloqueada: false, valor: DESTINO_ENTREGA },
  ];

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={`Mover ${orden.placa}`}
      subtitle={`Desde ${orden.etapaActual || 'Asignado'} · elige la etapa destino`}
      labelledBy="ficha-destino-title"
    >
      <ul className="ficha-destinos">
        {destinos.map((d) => (
          <li key={d.key}>
            <button
              type="button"
              className={`ficha-destino${d.bloqueada ? ' is-bloqueada' : ''}`}
              disabled={d.bloqueada}
              onClick={() => onElegir(d.valor)}
            >
              <span className="ficha-destino-textos">
                <span className="ficha-destino-nombre">{d.nombre}</span>
                <span className="ficha-destino-nota">{d.nota}</span>
              </span>
              <span className={d.bloqueada ? 'ficha-destino-icono' : 'ficha-destino-icono is-abierta'}>
                {d.bloqueada ? <IconCandado /> : <IconChevron />}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </BottomSheet>
  );
}
