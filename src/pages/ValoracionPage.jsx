import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Card, Empty, EmptyState, Mono, PlacaSearch, Spinner } from '../components/ui';
import { FilterChips, SkeletonCard } from '../components/mobile';
import { useEsMovil } from '../hooks/useMediaQuery';
import * as ordenService from '../services/ordenService';
import * as valoracionService from '../services/valoracionService';
import { FILTROS_VALORACION } from '../utils/constants';
import { fmtOrden, fmtPlaca } from '../utils/format';
import { estadoValoracionTag } from '../utils/valoracionExport';
import { colorTextoTag } from '../components/valoracion/colorTextoTag';
import '../styles/Valoracion.css';

const FILTROS = [FILTROS_VALORACION.SIN_VALORAR, FILTROS_VALORACION.SIN_CARGAR, FILTROS_VALORACION.CARGADAS];

// Estado vacío de escritorio por filtro
const VACIO_FILTRO = {
  [FILTROS_VALORACION.SIN_VALORAR]: ['No hay órdenes sin valorar', 'Todas las órdenes ya tienen hoja de valoración.'],
  [FILTROS_VALORACION.SIN_CARGAR]: [
    'No hay órdenes sin cargar a CESVI',
    'Todas las órdenes valoradas ya están cargadas, o aún no se ha valorado ninguna.',
  ],
  [FILTROS_VALORACION.CARGADAS]: ['Aún no hay órdenes cargadas a CESVI', 'Cuando marques una hoja como cargada a CESVI aparecerá aquí.'],
};

// Móvil: la fila de la tabla como tarjeta (mismos datos y misma acción)
function ValoracionTarjeta({ orden, onAbrir }) {
  const tag = estadoValoracionTag(orden.estadoValoracion);
  return (
    <article className="val-tarjeta" style={{ borderLeftColor: tag.color }}>
      <div className="val-tarjeta-cuerpo">
        <div className="val-tarjeta-fila">
          <span className="val-tarjeta-placa">{fmtPlaca(orden.placa)}</span>
          <span className="val-tarjeta-tag" style={{ color: colorTextoTag(tag.color) }}>
            {tag.label}
          </span>
        </div>
        <div className="val-tarjeta-veh">{orden.vehiculoTexto}</div>
        <div className="val-tarjeta-cli">
          <span>{orden.cliente && orden.cliente.nombre}</span>
          <span className="val-tarjeta-num">{fmtOrden(orden.numero)}</span>
        </div>
      </div>
      <button type="button" className="val-tarjeta-accion" onClick={onAbrir}>
        {orden.estadoValoracion === FILTROS_VALORACION.SIN_VALORAR ? 'CREAR HOJA →' : 'ABRIR HOJA →'}
      </button>
    </article>
  );
}

function ResumenValoracion({ orden, valoracion, onAbrir, onCerrar }) {
  const tag = estadoValoracionTag(orden.estadoValoracion);
  const nPiezas = valoracion ? (valoracion.detalles || []).length : 0;
  const nFotos = valoracion ? (valoracion.imagenes || []).length : 0;
  return (
    <Card className="val-resumen">
      <div className="val-resumen-main">
        <div className="val-resumen-placa-row">
          <span className="grc-placa" style={{ fontSize: 28 }}>
            {fmtPlaca(orden.placa)}
          </span>
          <span className="grc-tag" style={{ color: tag.color }}>
            {tag.label}
          </span>
        </div>
        <div className="val-resumen-campos">
          <div>
            <Mono color="var(--line)">VEHÍCULO</Mono>
            <div className="val-resumen-v">{orden.vehiculoTexto}</div>
          </div>
          <div>
            <Mono color="var(--line)">ORDEN</Mono>
            <div className="val-resumen-v">{fmtOrden(orden.numero)}</div>
          </div>
          <div>
            <Mono color="var(--line)">VALORACIÓN</Mono>
            <div className="val-resumen-v">
              {nPiezas} {nPiezas === 1 ? 'pieza' : 'piezas'} · {nFotos} {nFotos === 1 ? 'foto' : 'fotos'}
            </div>
          </div>
          <div>
            <Mono color="var(--line)">CLIENTE</Mono>
            <div className="val-resumen-v">{orden.cliente && orden.cliente.nombre}</div>
          </div>
        </div>
      </div>
      <div className="val-resumen-acciones">
        <button type="button" className="grc-btn grc-btn-primary" onClick={onAbrir}>
          ABRIR HOJA (.PDF)
        </button>
        <button type="button" className="grc-btn grc-btn-outline" onClick={onCerrar}>
          ← VOLVER A BUSCAR
        </button>
      </div>
    </Card>
  );
}

export default function ValoracionPage() {
  const navigate = useNavigate();
  const esMovil = useEsMovil();
  const [searchParams, setSearchParams] = useSearchParams();
  const filtroUrl = searchParams.get('filtro');
  const filtro = FILTROS.includes(filtroUrl) ? filtroUrl : FILTROS_VALORACION.SIN_VALORAR;

  const [conteo, setConteo] = useState({});
  const [filas, setFilas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const [placa, setPlaca] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [resultado, setResultado] = useState(null); // null | 'sinresultado' | { orden, valoracion }

  useEffect(() => {
    if (!filtroUrl) setSearchParams({ filtro: FILTROS_VALORACION.SIN_VALORAR }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cargarLista = useCallback(async (f) => {
    setCargando(true);
    setError('');
    try {
      const [c, fl] = await Promise.all([valoracionService.getConteo(), valoracionService.getOrdenesPorFiltro(f)]);
      setConteo(c);
      setFilas(fl);
    } catch (e) {
      setError(e.message || 'No se pudo cargar el listado de valoración.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarLista(filtro);
  }, [filtro, cargarLista]);

  const irAFiltro = (f) => {
    setResultado(null);
    setSearchParams({ filtro: f });
  };

  const buscar = async () => {
    const p = placa.trim();
    if (!p) return;
    setBuscando(true);
    setError('');
    setResultado(null);
    try {
      const orden = await ordenService.buscarOrdenPorPlaca(p);
      if (!orden) {
        setResultado('sinresultado');
        return;
      }
      // La orden del backend no trae estadoValoracion: se deduce de la valoración.
      const val = await valoracionService.getValoracion(orden.id);
      if (!val) {
        navigate(`/valoracion/${orden.id}`);
        return;
      }
      const estadoValoracion = val.cargadaCesvi ? FILTROS_VALORACION.CARGADAS : FILTROS_VALORACION.SIN_CARGAR;
      setResultado({ orden: { ...orden, estadoValoracion }, valoracion: val });
    } catch (e) {
      setError(e.message || 'No se pudo buscar la placa.');
    } finally {
      setBuscando(false);
    }
  };

  const filtros = useMemo(() => FILTROS.map((f) => ({ id: f, label: f, n: conteo[f] ?? 0 })), [conteo]);
  // Móvil: etiquetas cortas del estado (mismas que el tag de cada tarjeta)
  const chips = useMemo(() => filtros.map((f) => ({ id: f.id, label: estadoValoracionTag(f.id).label, conteo: f.n })), [filtros]);

  return (
    <div className="val-page">
      <div className="val-page-toolbar">
        <PlacaSearch
          value={placa}
          onChange={(v) => {
            setPlaca(v);
            setResultado(null);
          }}
          onSearch={buscar}
        />
        {esMovil ? (
          <FilterChips opciones={chips} valor={resultado ? null : filtro} onChange={irAFiltro} ariaLabel="Filtrar por estado de valoración" />
        ) : (
          <div className="val-page-filtros">
            {filtros.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`val-filtro-btn ${filtro === f.id && !resultado ? 'is-active' : ''}`}
                onClick={() => irAFiltro(f.id)}
              >
                {f.label} · {f.n}
              </button>
            ))}
          </div>
        )}
      </div>

      {buscando && <Spinner label="BUSCANDO PLACA" />}
      {error && (
        <Alert type="error" style={{ marginTop: 14 }}>
          {error}
        </Alert>
      )}

      {resultado === 'sinresultado' && (
        <div className="val-sinresultado">
          <div className="val-sinresultado-title">SIN RESULTADOS</div>
          <div className="val-sinresultado-texto">No existe una orden activa para esa placa. Verifica la placa o créala desde Nueva orden.</div>
        </div>
      )}

      {resultado && resultado !== 'sinresultado' && (
        <ResumenValoracion
          orden={resultado.orden}
          valoracion={resultado.valoracion}
          onAbrir={() => navigate(`/valoracion/${resultado.orden.id}`)}
          onCerrar={() => setResultado(null)}
        />
      )}

      {!resultado &&
        !buscando &&
        (cargando ? (
          esMovil ? (
            <div className="val-tarjetas">
              {[0, 1, 2].map((i) => (
                <SkeletonCard key={i} lineas={3} label="Cargando órdenes…" />
              ))}
            </div>
          ) : (
            <Spinner label="CARGANDO ÓRDENES" />
          )
        ) : filas.length === 0 ? (
          esMovil ? (
            <Empty>No hay órdenes en este filtro.</Empty>
          ) : (
            (() => {
              const [titulo, texto] = VACIO_FILTRO[filtro];
              const otro = filtros.find((f) => f.id !== filtro && f.n > 0);
              return (
                <EmptyState
                  compacto
                  titulo={titulo}
                  texto={texto}
                  secundaria={otro ? { label: `Ver ${otro.label} (${otro.n}) →`, onClick: () => irAFiltro(otro.id) } : undefined}
                />
              );
            })()
          )
        ) : esMovil ? (
          <div className="val-tarjetas">
            {filas.map((v) => (
              <ValoracionTarjeta key={v.id} orden={v} onAbrir={() => navigate(`/valoracion/${v.id}`)} />
            ))}
          </div>
        ) : (
          <div className="val-tabla-wrap">
            <table>
              <thead>
                <tr>
                  <th>PLACA</th>
                  <th>VEHÍCULO</th>
                  <th>CLIENTE</th>
                  <th>ORDEN</th>
                  <th>ESTADO</th>
                  <th>ACCIÓN</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((v) => {
                  const tag = estadoValoracionTag(v.estadoValoracion);
                  return (
                    <tr key={v.id}>
                      <td className="grc-placa">{fmtPlaca(v.placa)}</td>
                      <td>{v.vehiculoTexto}</td>
                      <td style={{ color: 'var(--sub)' }}>{v.cliente && v.cliente.nombre}</td>
                      <td>
                        <Mono color="var(--line)">{fmtOrden(v.numero)}</Mono>
                      </td>
                      <td>
                        <span className="grc-tag" style={{ color: tag.color }}>
                          {tag.label}
                        </span>
                      </td>
                      <td>
                        <button type="button" className="val-abrir-btn" onClick={() => navigate(`/valoracion/${v.id}`)}>
                          {v.estadoValoracion === FILTROS_VALORACION.SIN_VALORAR ? 'CREAR HOJA →' : 'ABRIR HOJA →'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
    </div>
  );
}
