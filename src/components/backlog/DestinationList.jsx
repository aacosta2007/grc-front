import React from 'react';
import { COLUMNAS_DESTINO, estaBloqueada, notaTecnico } from './tablero';

export const IconCandado = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <rect x="3" y="11" width="18" height="11" rx="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const IconChevron = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="m9 18 6-6-6-6" />
  </svg>
);

// Estado de una columna destino para la orden: mismos 3 estados de la ficha.
function estadoDe(col, orden) {
  if (col.nombre === orden.columna) return 'en-curso';
  if ((orden.etapasVisitadas || []).includes(col.id)) return 'completada';
  return 'pendiente';
}

const ESTADO_TEXTO = { 'en-curso': 'EN CURSO', completada: 'COMPLETADA', pendiente: 'PENDIENTE' };

// Lista de etapas destino para mover una orden sin arrastrar (lectores de pantalla, teclado, ⋯ del tablero).
export default function DestinationList({ orden, destinos = COLUMNAS_DESTINO, onElegir }) {
  return (
    <ul className="backlog-destinos" aria-label={`Etapas destino para ${orden.placa}`}>
      {destinos.map((col) => {
        const bloqueada = estaBloqueada(col, orden);
        const estado = estadoDe(col, orden);
        const nota = estado === 'en-curso' ? 'ETAPA ACTUAL' : bloqueada ? 'YA VISITADA · BLOQUEADA' : notaTecnico(col);
        return (
          <li key={col.nombre}>
            <button
              type="button"
              className={`backlog-destino backlog-destino--${estado}${bloqueada ? ' is-bloqueada' : ''}`}
              aria-disabled={bloqueada || undefined}
              onClick={() => {
                if (!bloqueada) onElegir(col.id);
              }}
            >
              <span className="backlog-destino-textos">
                <span className="backlog-destino-nombre">{col.nombre}</span>
                <span className="backlog-destino-nota">
                  <span className="backlog-destino-estado">{ESTADO_TEXTO[estado]}</span>
                  {` · ${nota}`}
                </span>
              </span>
              <span className="backlog-destino-icono">{bloqueada ? <IconCandado /> : <IconChevron />}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
