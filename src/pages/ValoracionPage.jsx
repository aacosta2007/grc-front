import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Empty, EmptyState, Mono, PlacaSearch, Spinner } from '../components/ui';
import { FilterChips, SkeletonCard } from '../components/mobile';
import { useEsMovil } from '../hooks/useMediaQuery';
import * as ordenService from '../services/ordenService';
import * as valoracionService from '../services/valoracionService';
import FichaResumenOrden from '../components/ficha/FichaResumenOrden';
import { ESTADO_ORDEN, FILTROS_VALORACION } from '../utils/constants';
import { fmtOrden, fmtPlaca, normalizarPlaca } from '../utils/format';
import { esEditable } from '../utils/ordenes';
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

const estadoDeValoracion = (valoracion) =>
  !valoracion ? FILTROS_VALORACION.SIN_VALORAR : valoracion.cargadaCesvi ? FILTROS_VALORACION.CARGADAS : FILTROS_VALORACION.SIN_CARGAR;

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// Resultado de buscar una placa: la ficha resumen de la orden con el estado de su valoración.
// Crear y editar la hoja solo en órdenes activas sin entregar (el backend responde 409 en las demás).
function ResultadoValoracion({ orden, valoracion, onNavegar }) {
  const tag = estadoValoracionTag(estadoDeValoracion(valoracion));
  const editable = esEditable(orden);
  const detalle = valoracion
    ? `${plural((valoracion.detalles || []).length, 'pieza', 'piezas')} · ${plural((valoracion.imagenes || []).length, 'foto', 'fotos')}`
    : editable
      ? 'La orden todavía no tiene hoja de valoración.'
      : 'Sin hoja de valoración. La orden ya no admite valorarse.';
  return (
    <FichaResumenOrden
      orden={orden}
      tags={[{ label: tag.label, color: tag.color }]}
      detalle={
        <div className="val-resultado-detalle">
          <Mono color="var(--line)">VALORACIÓN</Mono> <span>{detalle}</span>
        </div>
      }
    >
      <div className="val-resumen-acciones">
        {!valoracion && editable && (
          <button type="button" className="grc-btn grc-btn-primary" onClick={() => onNavegar(`/valoracion/${orden.id}`)}>
            CREAR VALORACIÓN
          </button>
        )}
        {valoracion && (
          <button type="button" className="grc-btn grc-btn-primary" onClick={() => onNavegar(`/valoracion/${orden.id}`)}>
            VER HOJA
          </button>
        )}
        {valoracion && editable && (
          <button type="button" className="grc-btn grc-btn-outline" onClick={() => onNavegar(`/valoracion/${orden.id}?editar=1`)}>
            EDITAR
          </button>
        )}
      </div>
    </FichaResumenOrden>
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
  const [resultado, setResultado] = useState(null); // null | 'sinresultado' | [{ orden, valoracion }]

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
      // Una placa puede tener varias órdenes activas (un siniestro por orden): se muestran todas
      const ordenes = (await ordenService.getOrdenesDePlaca(normalizarPlaca(p))).filter((o) => o.estado !== ESTADO_ORDEN.CANCELADA);
      if (!ordenes.length) {
        setResultado('sinresultado');
        return;
      }
      // Primero las que aún admiten valoración (activas sin entregar), luego la más reciente
      ordenes.sort((a, b) => Number(esEditable(b)) - Number(esEditable(a)) || Number(b.id) - Number(a.id));
      // La orden no trae el detalle de la valoración: se pide la de cada una (null = sin valorar)
      const valoraciones = await Promise.all(ordenes.map((o) => valoracionService.getValoracion(o.id)));
      setResultado(ordenes.map((orden, i) => ({ orden, valoracion: valoraciones[i] })));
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
          <div className="val-sinresultado-texto">No hay órdenes activas ni cerradas para esa placa. Verifica la placa o crea la orden desde Nueva orden.</div>
        </div>
      )}

      {Array.isArray(resultado) && (
        <div className="val-resultados">
          {resultado.length > 1 && (
            <Mono color="var(--sub)">
              {resultado.length} ÓRDENES PARA {fmtPlaca(resultado[0].orden.placa)}
            </Mono>
          )}
          {resultado.map(({ orden, valoracion }) => (
            <ResultadoValoracion key={orden.id} orden={orden} valoracion={valoracion} onNavegar={navigate} />
          ))}
          <div>
            <button type="button" className="grc-btn grc-btn-outline" onClick={() => setResultado(null)}>
              ← VOLVER A BUSCAR
            </button>
          </div>
        </div>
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
