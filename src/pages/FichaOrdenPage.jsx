import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import * as ordenService from '../services/ordenService';
import { Spinner, Alert, Button } from '../components/ui';
import { useEsMovil } from '../hooks/useMediaQuery';
import { fmtPlaca, fmtOrden, fmtFechaCorta } from '../utils/format';
import { ESTADO_ORDEN } from '../utils/constants';
import TabInformacion from '../components/ficha/TabInformacion';
import TabReparacion from '../components/ficha/TabReparacion';
import TabObservaciones from '../components/ficha/TabObservaciones';
import TabFotografias from '../components/ficha/TabFotografias';
import ValoracionPanel from '../components/valoracion/ValoracionPanel';
import TabInventario from '../components/inventario/TabInventario';
import '../styles/Ficha.css';

const TABS = [
  { id: 'info', label: 'Información' },
  { id: 'rep', label: 'Reparación' },
  { id: 'inv', label: 'Inventario' },
  { id: 'val', label: 'Valoración' },
  { id: 'obs', label: 'Observaciones' },
  { id: 'fotos', label: 'Fotografías' },
];

// En móvil Reparación va primero (es lo que se consulta de pie en el taller)
const TABS_MOVIL = [
  { id: 'rep', label: 'Reparación' },
  { id: 'inv', label: 'Inventario' },
  { id: 'info', label: 'Información' },
  { id: 'val', label: 'Valoración' },
  { id: 'obs', label: 'Observaciones' },
  { id: 'fotos', label: 'Fotos' },
];

const textoDias = (n) => `${n} ${n === 1 ? 'DÍA' : 'DÍAS'}`;

// Chip "Etapa · N días" de la cabecera móvil. El color sale de orden.alerta (mismo cálculo del backend
// que usan Alertas y el tablero) y siempre va acompañado de texto.
function estadoChip(orden) {
  const entregada = !!orden.fechaEntregaReal;
  if (entregada) return { texto: 'ENTREGADO', clase: 'is-completado' };
  if (orden.estado === ESTADO_ORDEN.CANCELADA) return { texto: 'CANCELADA', clase: 'is-normal' };
  if (orden.estado === ESTADO_ORDEN.CERRADA) return { texto: 'CERRADA SIN ENTREGA', clase: 'is-normal' };
  const etapa = orden.etapaActual || orden.columna;
  if (!etapa) return { texto: 'SIN INGRESO AL TALLER', clase: 'is-normal' };
  const dias = orden.diasEnEtapa != null ? ` · ${textoDias(orden.diasEnEtapa)}` : '';
  const alerta = orden.alerta || 'normal';
  const sufijo = alerta === 'vencido' ? ' · VENCIDO' : alerta === 'critico' ? ' · CRÍTICO' : '';
  const clase = alerta === 'vencido' || alerta === 'critico' ? 'is-critico' : alerta === 'proximo' ? 'is-proximo' : 'is-normal';
  return { texto: `${etapa}${dias}${sufijo}`, clase };
}

// Ficha completa de una orden: cabecera fija + 6 pestañas sincronizadas con ?tab=
export default function FichaOrdenPage() {
  const { idOrden } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const esMovil = useEsMovil();
  const tabs = esMovil ? TABS_MOVIL : TABS;
  const tabRefs = useRef({});

  const tabParam = searchParams.get('tab');
  const tabActual = TABS.some((t) => t.id === tabParam) ? tabParam : esMovil ? 'rep' : 'info';

  const [orden, setOrden] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const data = await ordenService.getOrden(idOrden);
      setOrden(data);
    } catch (e) {
      setError(e.message || 'No se pudo cargar la orden.');
      setOrden(null);
    } finally {
      setCargando(false);
    }
  }, [idOrden]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // Refresca la orden sin pantalla de carga (p. ej. cuando una cita cumplida marca una fecha)
  const refrescarOrden = useCallback(async () => {
    try {
      setOrden(await ordenService.getOrden(idOrden));
    } catch (e) {
      /* se conserva la orden que ya se ve */
    }
  }, [idOrden]);

  const irATab = (id) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', id);
    setSearchParams(next, { replace: true });
  };

  // Flechas / Inicio / Fin entre pestañas (patrón tablist con activación automática)
  const onTabKeyDown = (e) => {
    const idx = tabs.findIndex((t) => t.id === tabActual);
    let destino = null;
    if (e.key === 'ArrowRight') destino = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') destino = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') destino = 0;
    else if (e.key === 'End') destino = tabs.length - 1;
    if (destino == null) return;
    e.preventDefault();
    const id = tabs[destino].id;
    irATab(id);
    tabRefs.current[id]?.focus();
  };

  if (cargando) return <Spinner label="CARGANDO ORDEN" />;

  if (error || !orden) {
    return (
      <div className="ficha-page">
        <Alert type="error">{error || 'No se encontró la orden solicitada.'}</Alert>
        <Button variant="outline" className="ficha-volver" onClick={() => navigate('/ficha')} style={{ marginTop: 16 }}>
          ← VOLVER A BUSCAR
        </Button>
      </div>
    );
  }

  const chip = estadoChip(orden);

  return (
    <div className="ficha-page">
      {esMovil ? (
        <div className="ficha-m-cabecera">
          <div className="ficha-m-placa grc-placa">{fmtPlaca(orden.placa)}</div>
          <div className="ficha-m-sub">
            {orden.vehiculoTexto} · {orden.cliente.nombre}
          </div>
          <div className="ficha-m-chips">
            <span className={`ficha-m-chip ${chip.clase}`}>{chip.texto}</span>
            <span className="ficha-m-chip is-entrega">
              ENTREGA {orden.fechaEntregaEstimada ? fmtFechaCorta(orden.fechaEntregaEstimada) : '—'}
            </span>
          </div>
          {(orden.idOrdenOrigen || orden.garantias?.length > 0) && (
            <span className="ficha-garantia-links">
              {orden.idOrdenOrigen && (
                <Link to={`/ficha/${orden.idOrdenOrigen}`} className="ord-garantia-de">GARANTÍA DE OT {orden.idOrdenOrigen}</Link>
              )}
              {orden.garantias?.map((g) => (
                <Link key={g} to={`/ficha/${g}`} className="ord-garantias">GARANTÍA: OT {g}</Link>
              ))}
            </span>
          )}
        </div>
      ) : (
        <div className="ficha-cabecera">
          <div className="ficha-cabecera-info">
            <span className="grc-placa" style={{ fontSize: 24 }}>{fmtPlaca(orden.placa)}</span>
            <span className="ficha-cabecera-sub">
              {orden.vehiculoTexto} · {orden.cliente.nombre} · {fmtOrden(orden.numero ?? orden.id)}
            </span>
            {(orden.idOrdenOrigen || orden.garantias?.length > 0) && (
            <span className="ficha-garantia-links">
              {orden.idOrdenOrigen && (
                <Link to={`/ficha/${orden.idOrdenOrigen}`} className="ord-garantia-de">GARANTÍA DE OT {orden.idOrdenOrigen}</Link>
              )}
              {orden.garantias?.map((g) => (
                <Link key={g} to={`/ficha/${g}`} className="ord-garantias">GARANTÍA: OT {g}</Link>
              ))}
            </span>
          )}
          </div>
          <Button variant="outline" className="ficha-volver" onClick={() => navigate(`/ficha?placa=${orden.placa}`)}>
            ← VOLVER A BUSCAR
          </Button>
        </div>
      )}

      <div className="ficha-tabs" role="tablist" aria-label="Secciones de la ficha">
        {tabs.map((t) => {
          const activa = tabActual === t.id;
          return (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[t.id] = el;
              }}
              type="button"
              role="tab"
              id={`ficha-tab-${t.id}`}
              aria-selected={activa}
              aria-controls={`ficha-panel-${t.id}`}
              tabIndex={activa ? 0 : -1}
              className={`ficha-tab ${activa ? 'is-active' : ''}`}
              onClick={() => irATab(t.id)}
              onKeyDown={onTabKeyDown}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="ficha-tab-content" role="tabpanel" id={`ficha-panel-${tabActual}`} aria-labelledby={`ficha-tab-${tabActual}`}>
        {tabActual === 'info' && <TabInformacion orden={orden} irATab={irATab} onCambio={refrescarOrden} />}
        {tabActual === 'rep' && <TabReparacion orden={orden} onOrdenChange={setOrden} recargar={cargar} />}
        {tabActual === 'inv' && <TabInventario orden={orden} recargar={cargar} irATab={irATab} />}
        {tabActual === 'val' && <ValoracionPanel idOrden={orden.id} />}
        {tabActual === 'obs' && <TabObservaciones orden={orden} onOrdenChange={setOrden} recargar={cargar} irATab={irATab} />}
        {tabActual === 'fotos' && <TabFotografias orden={orden} irATab={irATab} />}
      </div>
    </div>
  );
}
