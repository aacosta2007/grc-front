import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Alert, Spinner } from '../components/ui';
import { BottomSheet, useToast } from '../components/mobile';
import StageChangeModal from '../components/StageChangeModal';
import EntregaModal from '../components/ficha/EntregaModal';
import DestinationList, { IconCandado } from '../components/backlog/DestinationList';
import {
  COLUMNAS_BASE,
  COLUMNAS_DESTINO,
  COLUMNA_ENTREGADO,
  columnaPorNombre,
  estaBloqueada,
  nombreCorto,
} from '../components/backlog/tablero';
import useArrastreTactil from '../hooks/useArrastreTactil';
import { useEsMovil } from '../hooks/useMediaQuery';
import * as ordenService from '../services/ordenService';
import { ETAPA_ENTREGADO_ID, etapaRequiereTecnico, getEtapa } from '../utils/constants';
import { fmtFechaCorta, fmtOrden, pluralDias } from '../utils/format';
import '../styles/Backlog.css';

const COLOR_ALERTA = {
  vencido: 'var(--red)',
  critico: 'var(--red)',
  proximo: 'var(--accent)',
  completado: 'var(--green)',
  normal: 'var(--line)',
};
const colorDe = (alerta) => COLOR_ALERTA[alerta] || 'var(--line)';

// Móvil: el texto usa --red-text y --sub (contraste sobre fondo oscuro); la barra lateral, el color de la alerta.
const COLOR_TEXTO_ALERTA = {
  vencido: 'var(--red-text)',
  critico: 'var(--red-text)',
  proximo: 'var(--accent)',
  completado: 'var(--green)',
};
const colorTextoDe = (alerta) => COLOR_TEXTO_ALERTA[alerta] || 'var(--sub)';

// Columna + hueco del tablero móvil (Backlog.css: .backlog-m-col 300 px, gap 10 px)
const PASO_COLUMNA = 310;

function TarjetaOrden({ orden, arrastrando, onDragStart, onDragEnd, onOpen, menuAbierto, onToggleMenu, onElegirDestino, destinos }) {
  const entregada = orden.columna === COLUMNA_ENTREGADO.nombre;
  const arrastrable = !entregada;
  const color = entregada ? colorDe('completado') : colorDe(orden.alerta);

  return (
    <div
      className="backlog-card"
      style={{ borderLeftColor: color, opacity: arrastrando ? 0.4 : 1 }}
      draggable={arrastrable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <button type="button" className="backlog-card-open" onClick={onOpen}>
        <div className="backlog-card-top">
          <span className="backlog-card-placa">{orden.placa}</span>
          <span className="backlog-card-ot">{fmtOrden(orden.numero)}</span>
        </div>
        <div className="backlog-card-vehiculo">{orden.vehiculoTexto}</div>
        <div className="backlog-card-cliente">{orden.cliente?.nombre}</div>
        <div className="backlog-card-footer">
          <span className="backlog-card-dias" style={{ color }}>
            {entregada ? `ENTREGADO ${fmtFechaCorta(orden.fechaEntregaReal)}` : pluralDias(orden.diasEnEtapa ?? 0)}
          </span>
          <span className="backlog-card-tecnico">
            {entregada ? orden.etapaActual || 'Desde Asignado' : orden.tecnicoActual?.nombre || 'Sin técnico'}
          </span>
        </div>
      </button>

      {arrastrable && (
        <div className="backlog-card-mover">
          <button
            type="button"
            className="backlog-mover-btn"
            aria-label={`Mover ${orden.placa} a otra etapa`}
            onClick={onToggleMenu}
          >
            MOVER
          </button>
          {menuAbierto && (
            <select
              autoFocus
              aria-label={`Elegir etapa destino para ${orden.placa}`}
              className="backlog-mover-select"
              defaultValue=""
              onChange={(e) => {
                const idEtapa = Number(e.target.value);
                if (idEtapa) onElegirDestino(idEtapa);
              }}
            >
              <option value="">Elegir etapa…</option>
              {destinos.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
    </div>
  );
}

const IconMover = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M5 9l-3 3 3 3" />
    <path d="M9 5l3-3 3 3" />
    <path d="M15 19l-3 3-3-3" />
    <path d="M19 9l3 3-3 3" />
    <path d="M2 12h20" />
    <path d="M12 2v20" />
  </svg>
);

const IconMas = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="5" r="1" />
    <circle cx="12" cy="12" r="1" />
    <circle cx="12" cy="19" r="1" />
  </svg>
);

function textoTecnico(orden, entregada) {
  if (entregada) return orden.etapaActual || 'Desde Asignado';
  if (orden.tecnicoActual?.nombre) return orden.tecnicoActual.nombre;
  const col = columnaPorNombre(orden.columna);
  if (col && col.id !== null && !etapaRequiereTecnico(col.id)) return 'No requiere técnico';
  return 'Sin técnico';
}

// Tarjeta del tablero móvil: toque corto abre la ficha, pulsación larga arrastra, ⋯ mueve sin arrastrar.
function TarjetaMovil({ orden, levantada, propsArrastre, onOpen, onMover }) {
  const entregada = orden.columna === COLUMNA_ENTREGADO.nombre;
  const alerta = entregada ? 'completado' : orden.alerta;
  return (
    <div className={`backlog-m-card${levantada ? ' is-levantada' : ''}`}>
      <button
        type="button"
        className="backlog-m-card-open"
        style={{ borderLeftColor: colorDe(alerta) }}
        aria-describedby={entregada ? undefined : 'backlog-m-ayuda'}
        onClick={onOpen}
        {...(entregada ? {} : propsArrastre)}
      >
        <span className="backlog-m-card-top">
          <span className="backlog-m-card-placa">{orden.placa}</span>
          <span className="backlog-m-card-ot">{fmtOrden(orden.numero)}</span>
        </span>
        <span className="backlog-m-card-vehiculo">{orden.vehiculoTexto}</span>
        <span className="backlog-m-card-cliente">{orden.cliente?.nombre}</span>
        <span className="backlog-m-card-footer">
          <span className="backlog-m-card-dias" style={{ color: colorTextoDe(alerta) }}>
            {entregada ? `ENTREGADO ${fmtFechaCorta(orden.fechaEntregaReal)}` : pluralDias(orden.diasEnEtapa ?? 0)}
          </span>
          <span className="backlog-m-card-tecnico">{textoTecnico(orden, entregada)}</span>
        </span>
      </button>
      {!entregada && (
        <button type="button" className="backlog-m-card-mas" aria-label={`Mover ${orden.placa}`} onClick={onMover}>
          <IconMas />
        </button>
      )}
    </div>
  );
}

function TableroMovil({ columnas, ordenes, pendiente, onAbrirFicha, onMover, onSoltar }) {
  const tableroRef = useRef(null);
  const [indice, setIndice] = useState(0);

  const ordenPorId = useCallback((id) => ordenes.find((o) => o.id === id) || null, [ordenes]);

  const { arrastre, propsArrastrable, suprimirClick } = useArrastreTactil({
    activo: true,
    contenedorRef: tableroRef,
    esValido: (nombreCol, orden) => {
      const col = columnaPorNombre(nombreCol);
      return !!col && !estaBloqueada(col, orden);
    },
    onSoltar: (orden, nombreCol) => onSoltar(orden, columnaPorNombre(nombreCol)),
  });

  const dragOrden = arrastre ? arrastre.item : null;
  const ordenPendiente = pendiente ? ordenPorId(pendiente.ordenId) : null;

  const irAColumna = (i) => {
    const t = tableroRef.current;
    if (!t) return;
    if (typeof t.scrollTo === 'function') t.scrollTo({ left: i * PASO_COLUMNA, behavior: 'smooth' });
    else t.scrollLeft = i * PASO_COLUMNA;
    setIndice(i);
  };

  const onScroll = (e) => {
    if (dragOrden) return;
    const i = Math.round(e.currentTarget.scrollLeft / PASO_COLUMNA);
    if (i !== indice) setIndice(i);
  };

  const estadoDe = (col) => {
    if (!dragOrden) return { origen: false, bloqueada: false, valida: false, sobre: false };
    const origen = col.nombre === dragOrden.columna;
    const bloqueada = estaBloqueada(col, dragOrden);
    return { origen, bloqueada, valida: !bloqueada, sobre: !bloqueada && arrastre.sobre === col.nombre };
  };

  const sobreCol = dragOrden && arrastre.sobre ? columnaPorNombre(arrastre.sobre) : null;
  const sobreBloqueada = sobreCol ? estaBloqueada(sobreCol, dragOrden) : false;

  return (
    <div className="backlog-m">
      <div id="backlog-m-ayuda" className="grc-visually-hidden">
        Toca para abrir la ficha. Mantén presionada para mover o usa el botón Mover.
      </div>
      <div className={`backlog-m-hint${dragOrden ? ' is-activo' : ''}`} role="status">
        <IconMover />
        {dragOrden ? `ARRASTRANDO ${dragOrden.placa} · SUELTA EN UNA ETAPA` : 'MANTÉN PRESIONADA UNA TARJETA PARA MOVERLA'}
      </div>

      <div className="backlog-m-mapa" role="group" aria-label="Mapa de etapas">
        {columnas.map((col, i) => {
          const est = estadoDe(col);
          const activo = dragOrden ? est.sobre : i === indice;
          const cls = [
            'grc-chip',
            'backlog-m-chip',
            activo ? 'grc-chip-activo' : '',
            dragOrden && est.valida ? 'is-valida' : '',
            dragOrden && est.bloqueada ? 'is-bloqueada' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={col.nombre}
              type="button"
              data-destino={col.nombre}
              className={cls}
              aria-label={`Ir a ${col.nombre}, ${col.cards.length} ${col.cards.length === 1 ? 'orden' : 'órdenes'}`}
              aria-current={!dragOrden && i === indice ? 'true' : undefined}
              onClick={() => irAColumna(i)}
            >
              {nombreCorto(col.nombre)}
              <span className="grc-chip-conteo">{col.cards.length}</span>
            </button>
          );
        })}
      </div>

      <div ref={tableroRef} className={`backlog-m-board${dragOrden ? ' is-arrastrando' : ''}`} onScroll={onScroll}>
        {columnas.map((col) => {
          const est = estadoDe(col);
          const estadoCol = !dragOrden
            ? 'normal'
            : est.origen
            ? 'origen'
            : est.bloqueada
            ? 'bloqueada'
            : est.sobre
            ? 'sobre'
            : 'valida';
          const nota = !dragOrden
            ? col.nota
            : est.origen
            ? 'ETAPA ACTUAL'
            : est.bloqueada
            ? col.id === null
              ? 'BLOQUEADA'
              : 'BLOQUEADA · YA VISITADA'
            : 'DISPONIBLE';
          const esPendiente = !!(pendiente && ordenPendiente && pendiente.columna === col.nombre);
          const vacia = !col.cards.length && !est.sobre && !esPendiente;
          return (
            <section
              key={col.nombre}
              data-destino={col.nombre}
              aria-label={`Etapa ${col.nombre}`}
              className={`backlog-m-col backlog-m-col--${estadoCol}`}
            >
              <div className="backlog-m-col-header">
                <div>
                  <div className="backlog-m-col-title">{col.nombre}</div>
                  <div className="backlog-m-col-nota">
                    {estadoCol === 'bloqueada' && <IconCandado size={12} />}
                    {nota}
                  </div>
                </div>
                <span className="backlog-m-col-count">{col.cards.length}</span>
              </div>
              <div className="backlog-m-col-body">
                {est.sobre && <div className="backlog-m-soltar">SOLTAR AQUÍ</div>}
                {esPendiente && (
                  <div className="backlog-m-pendiente">
                    <div className="backlog-m-pendiente-placa">{ordenPendiente.placa}</div>
                    <div className="backlog-m-pendiente-txt">PENDIENTE DE CONFIRMAR</div>
                  </div>
                )}
                {col.cards.map((orden) => (
                  <TarjetaMovil
                    key={orden.id}
                    orden={orden}
                    levantada={(dragOrden && dragOrden.id === orden.id) || (pendiente && pendiente.ordenId === orden.id)}
                    propsArrastre={propsArrastrable(orden)}
                    onOpen={() => {
                      if (!suprimirClick()) onAbrirFicha(orden);
                    }}
                    onMover={() => onMover(orden)}
                  />
                ))}
                {vacia && <div className="backlog-m-col-empty">{estadoCol === 'bloqueada' ? 'BLOQUEADA' : 'SIN ÓRDENES'}</div>}
              </div>
            </section>
          );
        })}
      </div>

      {dragOrden &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="backlog-m-fantasma"
            aria-hidden="true"
            style={{ left: arrastre.x, top: arrastre.y, borderLeftColor: colorDe(dragOrden.alerta) }}
          >
            <div className="backlog-m-card-top">
              <span className="backlog-m-card-placa">{dragOrden.placa}</span>
              <span className="backlog-m-card-ot">{fmtOrden(dragOrden.numero)}</span>
            </div>
            <div className="backlog-m-card-vehiculo">{dragOrden.vehiculoTexto}</div>
            <div
              className={`backlog-m-fantasma-destino${!sobreCol ? '' : sobreBloqueada ? ' is-bloqueada' : ' is-valida'}`}
            >
              {!sobreCol
                ? 'SUELTA EN UNA ETAPA'
                : sobreBloqueada
                ? `${sobreCol.nombre.toUpperCase()} · BLOQUEADA`
                : `→ ${sobreCol.nombre.toUpperCase()}`}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export default function BacklogPage() {
  const navigate = useNavigate();
  const esMovil = useEsMovil();
  const { mostrar } = useToast();
  const [ordenes, setOrdenes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [dragOrdenId, setDragOrdenId] = useState(null);
  const [modal, setModal] = useState(null); // { orden, etapaDestino } | { orden, entrega: true }
  const [menuMoverId, setMenuMoverId] = useState(null);
  const [moverOrden, setMoverOrden] = useState(null); // hoja ⋯ (móvil)
  const [pendiente, setPendiente] = useState(null); // { ordenId, columna } tras soltar en móvil

  const cargar = useCallback(
    () =>
      ordenService
        .getOrdenesKanban()
        .then((data) => {
          setOrdenes(data);
          setError('');
        })
        .catch((e) => setError(e.message || 'No se pudieron cargar las órdenes del tablero'))
        .finally(() => setCargando(false)),
    []
  );

  useEffect(() => {
    cargar();
  }, [cargar]);

  const draggingOrden = useMemo(() => ordenes.find((o) => o.id === dragOrdenId) || null, [ordenes, dragOrdenId]);

  const columnas = useMemo(
    () =>
      COLUMNAS_BASE.map((col) => ({
        ...col,
        cards: ordenes.filter((o) => o.columna === col.nombre),
      })),
    [ordenes]
  );

  const abrirModalPara = (orden, idEtapa) => {
    setMenuMoverId(null);
    if (idEtapa === ETAPA_ENTREGADO_ID) {
      setModal({ orden, entrega: true });
      return;
    }
    const etapa = getEtapa(idEtapa);
    if (!etapa) return;
    setModal({ orden, etapaDestino: etapa });
  };

  const onDragStartCard = (orden) => (e) => {
    setDragOrdenId(orden.id);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', String(orden.id));
    } catch {
      // Firefox exige setData; se ignora si el navegador no lo permite.
    }
  };
  const onDragEndCard = () => setDragOrdenId(null);

  const onDragOverCol = (col) => (e) => {
    if (draggingOrden && !estaBloqueada(col, draggingOrden)) e.preventDefault();
  };
  const onDropCol = (col) => (e) => {
    e.preventDefault();
    if (!draggingOrden || estaBloqueada(col, draggingOrden)) return;
    abrirModalPara(draggingOrden, col.id);
  };

  // Arrastre táctil: la tarjeta queda "Pendiente de confirmar" en el destino hasta guardar o cancelar
  const onSoltarMovil = (orden, col) => {
    if (!col) return;
    setPendiente({ ordenId: orden.id, columna: col.nombre });
    abrirModalPara(orden, col.id);
  };

  const cerrarModal = () => {
    setModal(null);
    setPendiente(null);
  };

  const onSavedModal = (ordenActualizada) => {
    const etapaNombre = modal ? (modal.entrega ? COLUMNA_ENTREGADO.nombre : modal.etapaDestino.nombre) : '';
    setModal(null);
    cargar().then(() => {
      setPendiente(null);
      mostrar(`${ordenActualizada.placa} pasó a ${etapaNombre}`, { tipo: 'exito' });
    });
  };

  const destinosValidos = (orden) => COLUMNAS_DESTINO.filter((col) => !estaBloqueada(col, orden));

  if (cargando) return <Spinner label="CARGANDO TABLERO" />;
  if (error) return <Alert type="error">{error}</Alert>;

  return (
    <div>
      {esMovil ? (
        <TableroMovil
          columnas={columnas}
          ordenes={ordenes}
          pendiente={pendiente}
          onAbrirFicha={(orden) => navigate(`/ficha/${orden.id}`)}
          onMover={setMoverOrden}
          onSoltar={onSoltarMovil}
        />
      ) : (
        <>
          <div className="backlog-toolbar">
            <span className="backlog-draghint">
              {draggingOrden ? `ARRASTRANDO ${draggingOrden.placa}` : 'TABLERO DE ETAPAS'}
            </span>
            <span className="backlog-draghelp">Arrastra una tarjeta a otra etapa. Las etapas ya visitadas quedan bloqueadas.</span>
          </div>

          <div className="backlog-board">
            {columnas.map((col) => {
              const bloqueada = draggingOrden ? estaBloqueada(col, draggingOrden) : false;
              const estadoCol = draggingOrden ? (bloqueada ? 'bloqueada' : 'valida') : 'normal';
              return (
                <div
                  key={col.nombre}
                  className={`backlog-col backlog-col--${estadoCol}`}
                  onDragOver={onDragOverCol(col)}
                  onDrop={onDropCol(col)}
                >
                  <div className="backlog-col-header">
                    <div>
                      <div className="backlog-col-title">{col.nombre}</div>
                      {col.nota && <div className="backlog-col-nota">{col.nota}</div>}
                    </div>
                    <div className="backlog-col-count">{col.cards.length}</div>
                  </div>
                  <div className="backlog-col-body">
                    {col.cards.map((orden) => (
                      <TarjetaOrden
                        key={orden.id}
                        orden={orden}
                        arrastrando={dragOrdenId === orden.id}
                        onDragStart={onDragStartCard(orden)}
                        onDragEnd={onDragEndCard}
                        onOpen={() => navigate(`/ficha/${orden.id}`)}
                        menuAbierto={menuMoverId === orden.id}
                        onToggleMenu={() => setMenuMoverId((v) => (v === orden.id ? null : orden.id))}
                        onElegirDestino={(idEtapa) => abrirModalPara(orden, idEtapa)}
                        destinos={destinosValidos(orden)}
                      />
                    ))}
                    {!col.cards.length && (
                      <div className="backlog-col-empty">{bloqueada ? 'ETAPA VISITADA · BLOQUEADA' : 'SIN ÓRDENES'}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <BottomSheet
        open={!!moverOrden}
        onClose={() => setMoverOrden(null)}
        title={moverOrden ? `Mover ${moverOrden.placa}` : ''}
        subtitle={moverOrden ? `Desde ${moverOrden.etapaActual || 'Asignado'} · elige la etapa destino` : ''}
      >
        {moverOrden && (
          <DestinationList
            orden={moverOrden}
            onElegir={(idEtapa) => {
              const orden = moverOrden;
              setMoverOrden(null);
              abrirModalPara(orden, idEtapa);
            }}
          />
        )}
      </BottomSheet>

      {modal?.entrega && <EntregaModal orden={modal.orden} onClose={cerrarModal} onSaved={onSavedModal} />}

      {modal && !modal.entrega && (
        <StageChangeModal
          orden={modal.orden}
          etapaDestino={modal.etapaDestino}
          onClose={cerrarModal}
          onSaved={onSavedModal}
        />
      )}
    </div>
  );
}
