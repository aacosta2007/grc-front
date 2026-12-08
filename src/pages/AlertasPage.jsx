import React, { useEffect, useId, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as dashboardService from '../services/dashboardService';
import { Alert, Card, EmptyState, Spinner } from '../components/ui';
import { Skeleton } from '../components/mobile';
import { useEsMovil } from '../hooks/useMediaQuery';
import { ETAPAS_CARGA } from '../utils/constants';
import { fmtHora } from '../utils/format';
import '../styles/Alertas.css';

const TARJETAS_ALERTA = [
  { tipo: 'critico', label: 'Críticos', desc: 'Exceden el límite de días de su etapa', color: 'var(--red)', danger: true },
  { tipo: 'vencido', label: 'Vencidos', desc: 'Fecha de entrega ya superada', color: 'var(--red)', danger: false },
  { tipo: 'proximo', label: 'Próximos a vencer', desc: 'Entrega estimada en 3 días o menos', color: 'var(--accent)', danger: false },
  { tipo: 'proceso', label: 'En proceso', desc: 'Órdenes activas dentro del plazo', color: 'var(--sub)', danger: false },
];

// En móvil las cifras rojas usan el tono de texto legible sobre card (el punto conserva --red)
const COLOR_CIFRA_MOVIL = { critico: 'var(--red-text)', vencido: 'var(--red-text)' };

const CAMPO_RESUMEN = { critico: 'criticos', vencido: 'vencidos', proximo: 'proximos', proceso: 'enProceso' };

const MOSTRAR_INICIAL = 5;

function Chevron({ abajo = false, girado = false }) {
  return (
    <svg
      className={`alertas-chevron${girado ? ' is-girado' : ''}`}
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={abajo ? 'm6 9 6 6 6-6' : 'm9 18 6-6-6-6'} />
    </svg>
  );
}

// Carga en móvil: mantiene el layout (KPIs, cuadrícula 2×2 y lista de movimientos)
function AlertasSkeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="grc-visually-hidden">Cargando alertas…</span>
      <div className="alertas-top-grid">
        <Card className="alertas-skel-card"><Skeleton lineas={3} alto={[11, 34, 11]} /></Card>
        <Card className="alertas-skel-card"><Skeleton lineas={3} alto={[11, 34, 11]} /></Card>
      </div>
      <div className="alertas-cards-grid alertas-skel-grid">
        {TARJETAS_ALERTA.map((a) => (
          <Card key={a.tipo} className="alertas-skel-card alertas-skel-alerta"><Skeleton lineas={3} alto={[11, 34, 10]} /></Card>
        ))}
      </div>
      <Card className="alertas-skel-card alertas-skel-movs"><Skeleton lineas={5} /></Card>
    </div>
  );
}

export default function AlertasPage() {
  const navigate = useNavigate();
  const esMovil = useEsMovil();
  const idBase = useId();
  const [resumen, setResumen] = useState(null);
  const [movimientos, setMovimientos] = useState([]);
  const [carga, setCarga] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [movsExpandido, setMovsExpandido] = useState(false);
  const [cargaAbierta, setCargaAbierta] = useState(false);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError('');
    Promise.all([
      dashboardService.getResumenDashboard(),
      dashboardService.getMovimientosRecientes(),
      dashboardService.getCargaPorEtapa(),
    ])
      .then(([r, m, c]) => {
        if (!activo) return;
        setResumen(r);
        setMovimientos(m || []);
        setCarga(c || []);
      })
      .catch((err) => {
        if (activo) setError((err && err.message) || 'No se pudo cargar el panel de alertas.');
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, []);

  const cargaMax = useMemo(() => carga.reduce((max, c) => Math.max(max, c.n), 0), [carga]);
  const cargaEtapaTop = useMemo(() => {
    if (cargaMax <= 0) return null;
    const top = carga.find((c) => c.n === cargaMax);
    return top ? top.etapa : null;
  }, [carga, cargaMax]);

  if (cargando) return esMovil ? <AlertasSkeleton /> : <Spinner label="CARGANDO ALERTAS" />;
  if (error) return <Alert type="error">{error}</Alert>;
  if (!resumen) return null;

  const movsVisibles = movsExpandido ? movimientos : movimientos.slice(0, MOSTRAR_INICIAL);
  const hayMasMovs = movimientos.length > MOSTRAR_INICIAL;
  const textoVerMas = movsExpandido ? 'VER MENOS' : 'VER MÁS';
  const sinMovs =
    movsVisibles.length === 0 &&
    (esMovil ? (
      <div className="grc-empty">SIN MOVIMIENTOS EN LAS ÚLTIMAS 24 HORAS</div>
    ) : (
      <EmptyState compacto titulo="Sin movimientos" texto="No hubo cambios de etapa en las últimas 24 horas." />
    ));

  const filasCarga = ETAPAS_CARGA.map((nombre) => {
    const c = carga.find((x) => x.etapa === nombre) || { etapa: nombre, n: 0 };
    const pct = cargaMax > 0 ? Math.round((c.n / cargaMax) * 100) : 0;
    const esTop = cargaMax > 0 && c.etapa === cargaEtapaTop;
    return (
      <div className="alertas-carga-row" key={nombre}>
        <div className="alertas-carga-head">
          <span className="alertas-carga-etapa">{nombre}</span>
          <span className="alertas-carga-n">{c.n}</span>
        </div>
        <div className="alertas-carga-track">
          <div className="alertas-carga-fill" style={{ width: `${pct}%`, background: esTop ? 'var(--accent)' : 'var(--sub)' }} />
        </div>
      </div>
    );
  });

  return (
    <div>
      <div className="alertas-top-grid">
        <button type="button" className="alertas-top-card" onClick={() => navigate('/alertas/avisos/taller')}>
          {esMovil ? (
            <div>
              <div className="alertas-top-label">EN TALLER</div>
              <div className="alertas-top-cifra">
                <span className="alertas-top-value" style={{ color: 'var(--text)' }}>{resumen.enTaller}</span>
                <span className="alertas-top-hoy">+{resumen.ingresosHoy} HOY</span>
              </div>
              <div className="alertas-top-hint">VER LISTA ›</div>
            </div>
          ) : (
            <>
              <div>
                <div className="alertas-top-label">VEHÍCULOS EN TALLER</div>
                <div className="alertas-top-value" style={{ color: 'var(--text)' }}>{resumen.enTaller}</div>
                <div className="alertas-top-hint">VER LISTA →</div>
              </div>
              <div className="alertas-top-side" style={{ color: 'var(--accent)' }}>
                +{resumen.ingresosHoy} INGRESOS
                <br />
                HOY
              </div>
            </>
          )}
        </button>

        <button type="button" className="alertas-top-card" onClick={() => navigate('/alertas/avisos/fuera')}>
          {esMovil ? (
            <div>
              <div className="alertas-top-label">FUERA DEL TALLER</div>
              <div className="alertas-top-value" style={{ color: 'var(--sub)' }}>{resumen.fuera}</div>
              <div className="alertas-top-hint">VER LISTA ›</div>
            </div>
          ) : (
            <>
              <div>
                <div className="alertas-top-label">FUERA DEL TALLER</div>
                <div className="alertas-top-value" style={{ color: 'var(--sub)' }}>{resumen.fuera}</div>
                <div className="alertas-top-hint">VER LISTA →</div>
              </div>
              <div className="alertas-top-side" style={{ color: 'var(--line)' }}>
                ENTREGADOS
                <br />O EN ESPERA
              </div>
            </>
          )}
        </button>
      </div>

      <div className="alertas-section-head">
        {esMovil ? (
          <h2 className="grc-section-title alertas-section-title">Alertas de entrega</h2>
        ) : (
          <>
            <div className="grc-section-title">Alertas de entrega</div>
            <div className="alertas-section-help">Clic en una tarjeta para abrir la lista de avisos</div>
          </>
        )}
      </div>

      <div className="alertas-cards-grid">
        {TARJETAS_ALERTA.map((a) => (
          <button
            key={a.tipo}
            type="button"
            className={`alertas-alert-card ${a.danger ? 'is-danger' : ''}`}
            onClick={() => navigate(`/alertas/avisos/${a.tipo}`)}
          >
            <div className="alertas-alert-head">
              <span className="grc-dot" style={{ background: a.color }} />
              <span className="alertas-alert-label">{a.label}</span>
            </div>
            <div className="alertas-alert-value" style={{ color: (esMovil && COLOR_CIFRA_MOVIL[a.tipo]) || a.color }}>
              {resumen[CAMPO_RESUMEN[a.tipo]] ?? 0}
            </div>
            <div className="alertas-alert-desc">{a.desc}</div>
            {!esMovil && <div className="alertas-alert-foot">VER LISTA →</div>}
          </button>
        ))}
      </div>

      {esMovil ? (
        <>
          <section className="alertas-panel alertas-panel-movs" aria-labelledby={`${idBase}-movs`}>
            <div className="alertas-panel-head">
              <h2 id={`${idBase}-movs`} className="grc-panel-title alertas-panel-h2">
                Movimientos recientes
              </h2>
              <span className="alertas-panel-meta">24 H</span>
            </div>
            <div className="alertas-mov-list">
              {sinMovs}
              {movsVisibles.map((r) => {
                const contenido = (
                  <>
                    <span className="alertas-mov-hora">{fmtHora(r.fecha)}</span>
                    <span className="alertas-mov-cuerpo">
                      <span className="alertas-mov-placa">{r.placa}</span>
                      <span className="alertas-mov-texto">{r.texto}</span>
                    </span>
                  </>
                );
                return r.idOrden ? (
                  <button
                    type="button"
                    key={r.id}
                    className="alertas-mov-row alertas-mov-tap"
                    onClick={() => navigate(`/ficha/${r.idOrden}`)}
                  >
                    {contenido}
                    <Chevron />
                  </button>
                ) : (
                  <div key={r.id} className="alertas-mov-row">
                    {contenido}
                  </div>
                );
              })}
            </div>
            {hayMasMovs && (
              <button
                type="button"
                className="alertas-mov-vermas"
                aria-expanded={movsExpandido}
                onClick={() => setMovsExpandido((v) => !v)}
              >
                {textoVerMas}
              </button>
            )}
          </section>

          <section className="alertas-panel alertas-panel-carga">
            <h2 className="alertas-acordeon-h2">
              <button
                type="button"
                className="alertas-acordeon-btn"
                aria-expanded={cargaAbierta}
                aria-controls={`${idBase}-carga`}
                onClick={() => setCargaAbierta((v) => !v)}
              >
                <span className="alertas-acordeon-titulo">Carga por etapa</span>
                <span className="alertas-acordeon-resumen">
                  {cargaEtapaTop ? `${cargaEtapaTop} · ${cargaMax}` : 'SIN CARGA'}
                  <Chevron abajo girado={cargaAbierta} />
                </span>
              </button>
            </h2>
            <div id={`${idBase}-carga`} className="alertas-carga-body" hidden={!cargaAbierta}>
              {filasCarga}
            </div>
          </section>
        </>
      ) : (
        <div className="alertas-panels-grid">
          <div className="alertas-panel">
            <div className="alertas-panel-head">
              <span className="grc-panel-title">Movimientos recientes</span>
              {hayMasMovs && (
                <button type="button" className="grc-btn grc-btn-outline grc-btn-sm" onClick={() => setMovsExpandido((v) => !v)}>
                  {textoVerMas}
                </button>
              )}
            </div>
            <div className="alertas-mov-list" style={{ maxHeight: movsExpandido ? 420 : undefined }}>
              {sinMovs}
              {movsVisibles.map((r) => (
                <div className="alertas-mov-row" key={r.id}>
                  <div className="alertas-mov-hora">{fmtHora(r.fecha)}</div>
                  <div style={{ minWidth: 0 }}>
                    {r.idOrden ? (
                      <button type="button" className="alertas-mov-placa" onClick={() => navigate(`/ficha/${r.idOrden}`)}>
                        {r.placa}
                      </button>
                    ) : (
                      <div className="alertas-mov-placa" style={{ cursor: 'default' }}>{r.placa}</div>
                    )}
                    <div className="alertas-mov-texto">{r.texto}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="alertas-mov-foot">
              {movsExpandido
                ? `ÚLTIMAS 24 HORAS · ${movimientos.length} MOVIMIENTOS`
                : `MOSTRANDO ${movsVisibles.length} DE ${movimientos.length} EN LAS ÚLTIMAS 24 HORAS`}
            </div>
          </div>

          <div className="alertas-panel">
            <div className="alertas-panel-head">
              <span className="grc-panel-title">Carga por etapa</span>
            </div>
            <div className="alertas-carga-body">{filasCarga}</div>
          </div>
        </div>
      )}
    </div>
  );
}
