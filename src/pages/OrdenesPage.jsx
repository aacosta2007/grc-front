// Módulo Órdenes: lista de todas las órdenes del taller con pestañas excluyentes (En taller · Fuera del taller ·
// Cerradas · Canceladas), filtro de valoración o de cierre, búsqueda y acciones por orden.
// Diseño: Ordenes.dc.html (tabla densa en escritorio, tarjetas en móvil).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as ordenService from '../services/ordenService';
import { useAuth } from '../context/AuthContext';
import { Button, EmptyState } from '../components/ui';
import { BottomSheet, useToast } from '../components/mobile';
import ListaAcciones from '../components/ordenes/ListaAcciones';
import ModalesOrden from '../components/ordenes/ModalesOrden';
import { useEsMovil } from '../hooks/useMediaQuery';
import { diffDias, fmtCelular, fmtFechaCorta, fmtPlaca } from '../utils/format';
import { accionesDe, alertaVisible, etapaVisible, esCancelada } from '../utils/ordenes';
import '../styles/Ordenes.css';

const TABS = [
  { id: 'taller', label: 'En taller', corto: 'En taller', dot: 'taller' },
  { id: 'fuera', label: 'Fuera del taller', corto: 'Fuera', dot: 'fuera' },
  { id: 'cerradas', label: 'Cerradas', corto: 'Cerradas', dot: 'cerradas' },
  { id: 'canceladas', label: 'Canceladas', corto: 'Canceladas', dot: 'canceladas' },
];

const FILTROS_VALORACION = [
  { id: 'todas', label: 'Todas' },
  { id: 'valoradas', label: 'Valoradas' },
  { id: 'no_valoradas', label: 'No valoradas' },
];
const FILTROS_CIERRE = [
  { id: 'todas', label: 'Todas' },
  { id: 'entregadas', label: 'Entregadas' },
  { id: 'sin_entrega', label: 'Sin entrega' },
];

const TEXTO_VACIO = {
  taller: ['No hay órdenes en el taller', 'Cuando un vehículo ingrese al taller aparecerá aquí.'],
  fuera: ['No hay órdenes fuera del taller', 'Aquí aparecen las órdenes activas en cotización o con el vehículo afuera.'],
  cerradas: ['Aún no hay órdenes cerradas', 'Al entregar el vehículo o cerrar la orden sin entrega, pasa a esta lista.'],
  canceladas: ['No hay órdenes canceladas', 'Las órdenes canceladas se consultan y se reactivan desde aquí.'],
};

const ETIQUETA_FILTRO_VACIO = { valoradas: 'valorada', no_valoradas: 'sin valorar', entregadas: 'entregada', sin_entrega: 'cerrada sin entrega' };

const CONTEO_VACIO = {
  taller: 0,
  fuera: 0,
  cerradas: 0,
  canceladas: 0,
  valoracion: {},
  cierre: { entregadas: 0, sinEntrega: 0 },
};

const valoracionDe = (conteos, tab) => (conteos.valoracion && conteos.valoracion[tab]) || { valoradas: 0, noValoradas: 0 };

// Texto y tono de la columna "Entrega est." (o de cierre en cerradas)
function entregaVisible(o) {
  if (o.estado === 'CERRADA') {
    return {
      fecha: fmtFechaCorta(o.fechaEntregaReal || o.fechaEstado),
      sub: o.fechaEntregaReal ? 'ENTREGADA' : 'CERRADA SIN ENTREGA',
      tono: 'muted',
    };
  }
  if (esCancelada(o)) return { fecha: '—', sub: 'CANCELADA', tono: 'muted' };
  if (!o.fechaEntregaEstimada) return { fecha: '—', sub: 'SIN FECHA', tono: 'muted' };
  const n = diffDias(new Date(), o.fechaEntregaEstimada);
  const sub = n < 0 ? `HACE ${-n} D` : n === 0 ? 'HOY' : `EN ${n} D`;
  const a = alertaVisible(o);
  return { fecha: fmtFechaCorta(o.fechaEntregaEstimada), sub, tono: a.tono === 'muted' ? 'muted' : a.tono };
}

function diasVisible(o) {
  if (o.diasEnTaller == null || !o.fechaIngresoReparacion) return { n: '—', sub: 'SIN INGRESO', largo: 'SIN INGRESO' };
  const n = o.diasEnTaller;
  const unidad = n === 1 ? 'DÍA' : 'DÍAS';
  return { n: String(n), sub: unidad, largo: `${n} ${unidad} EN TALLER` };
}

function Garantias({ o, movil }) {
  return (
    <>
      {o.idOrdenOrigen && <div className={`ord-garantia-de${movil ? ' is-movil' : ''}`}>GARANTÍA DE OT {o.idOrdenOrigen}</div>}
      {o.garantias && o.garantias.length > 0 && (
        <div className={`ord-garantias${movil ? ' is-movil' : ''}`}>GARANTÍAS: {o.garantias.map((x) => `OT ${x}`).join(', ')}</div>
      )}
    </>
  );
}

function IconoMenu({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="19" cy="12" r="1.8" />
    </svg>
  );
}

function FilaTabla({ o, rol, menuAbierto, onMenu, onElegir, onAbrir }) {
  const et = etapaVisible(o, fmtFechaCorta);
  const al = alertaVisible(o);
  const en = entregaVisible(o);
  const di = diasVisible(o);
  const acciones = accionesDe(o, rol);
  return (
    <tr className={`ord-fila ord-barra-${al.barra}${menuAbierto ? ' is-menu' : ''}`} onClick={onAbrir}>
      <td>
        <Link to={`/ficha/${o.id}`} className="ord-ot" onClick={(e) => e.stopPropagation()} aria-label={`Abrir ficha de la OT ${o.id}`}>
          OT {o.id}
        </Link>
        <Garantias o={o} />
      </td>
      <td>
        <div className="ord-placa">{fmtPlaca(o.placa)}</div>
        <div className="ord-sub ord-corta">
          {[`${o.vehiculo.marca || ''} ${o.vehiculo.modelo || ''}`.trim(), o.vehiculo.color].filter(Boolean).join(' · ')}
        </div>
      </td>
      <td>
        <div className="ord-cliente ord-corta">{o.cliente.nombre}</div>
        <div className="ord-cel">{fmtCelular(o.cliente.celular)}</div>
      </td>
      <td>
        <div className={`ord-etapa ord-c-${et.color} ord-corta`}>{et.texto}</div>
        <div className="ord-sub ord-corta">{et.sub}</div>
      </td>
      <td>
        <div className="ord-dias">{di.n}</div>
        <div className="ord-mini">{di.sub}</div>
      </td>
      <td>
        <div className="ord-fecha">{en.fecha}</div>
        <div className={`ord-mini ord-c-${en.tono}`}>{en.sub}</div>
      </td>
      <td>
        <div className={`ord-val ${o.valorada ? '' : 'is-sin'}`}>
          <span className="ord-val-punto" aria-hidden="true" />
          {o.valorada ? 'VALORADA' : 'SIN VALORAR'}
        </div>
        <div className={`ord-cesvi ${o.valorada ? (o.cargadaCesvi ? 'is-ok' : 'is-pend') : ''}`}>
          {o.valorada ? (o.cargadaCesvi ? 'CESVI · CARGADA' : 'CESVI · SIN CARGAR') : 'CESVI · —'}
        </div>
      </td>
      <td>
        <span className={`ord-insignia ord-c-${al.tono}`}>{al.texto}</span>
      </td>
      <td className="ord-td-menu">
        <button
          type="button"
          className="ord-menu-btn"
          aria-label={`Acciones de la OT ${o.id}`}
          aria-haspopup="true"
          aria-expanded={menuAbierto}
          onClick={(e) => {
            e.stopPropagation();
            onMenu();
          }}
        >
          <IconoMenu />
        </button>
        {menuAbierto && (
          <div className="ord-menu" role="group" aria-label={`Acciones de la OT ${o.id}`} onClick={(e) => e.stopPropagation()}>
            <div className="ord-menu-titulo">
              OT {o.id} · {fmtPlaca(o.placa)}
            </div>
            <ListaAcciones acciones={acciones} onElegir={onElegir} idBase={`ord-${o.id}`} />
          </div>
        )}
      </td>
    </tr>
  );
}

function TarjetaMovil({ o, onAbrir, onMenu }) {
  const et = etapaVisible(o, fmtFechaCorta);
  const al = alertaVisible(o);
  const en = entregaVisible(o);
  const di = diasVisible(o);
  return (
    <article className={`ord-card ord-barra-${al.barra}`}>
      <div
        className="ord-card-cuerpo"
        role="link"
        tabIndex={0}
        aria-label={`Abrir ficha de la OT ${o.id}, placa ${fmtPlaca(o.placa)}`}
        onClick={onAbrir}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onAbrir();
        }}
      >
        <div className="ord-card-top">
          <span className="ord-card-placa">{fmtPlaca(o.placa)}</span>
          <span className="ord-card-ot">OT {o.id}</span>
        </div>
        <div className="ord-card-veh">
          {[`${o.vehiculo.marca || ''} ${o.vehiculo.modelo || ''}`.trim(), o.vehiculo.color].filter(Boolean).join(' · ')}
        </div>
        <Garantias o={o} movil />
        <div className="ord-card-etapa">
          <span className={`ord-card-etapa-t ord-c-${et.color}`}>{et.texto}</span>
          <span className="ord-card-etapa-s ord-corta">{et.sub}</span>
        </div>
        <div className="ord-card-grid">
          <span>
            <span className="ord-card-k">CLIENTE</span>
            <span className="ord-card-v ord-corta">{o.cliente.nombre}</span>
            <span className="ord-card-cel">{fmtCelular(o.cliente.celular)}</span>
          </span>
          <span>
            <span className="ord-card-k">ENTREGA EST.</span>
            <span className="ord-card-fecha">{en.fecha}</span>
            <span className={`ord-card-fsub ord-c-${en.tono}`}>{en.sub}</span>
          </span>
        </div>
        <div className="ord-card-val">
          <span className={o.valorada ? '' : 'ord-c-muted'}>{o.valorada ? 'VALORADA' : 'SIN VALORAR'}</span>
          <span className={o.valorada ? (o.cargadaCesvi ? 'ord-c-verde' : 'ord-c-naranja') : 'ord-c-muted'}>
            {o.valorada ? (o.cargadaCesvi ? 'CESVI · CARGADA' : 'CESVI · SIN CARGAR') : 'CESVI · —'}
          </span>
        </div>
      </div>
      <div className="ord-card-pie">
        <span className="ord-card-dias">{di.largo}</span>
        <div className="ord-card-pie-der">
          <span className={`ord-insignia ord-insignia-movil ord-c-${al.tono}`}>{al.corto}</span>
          <button type="button" className="ord-menu-btn ord-menu-btn-movil" aria-label={`Acciones de la OT ${o.id}`} aria-haspopup="dialog" onClick={onMenu}>
            <IconoMenu size={20} />
          </button>
        </div>
      </div>
    </article>
  );
}

export default function OrdenesPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { rol } = useAuth();
  const esMovil = useEsMovil();

  const [tab, setTab] = useState('taller');
  const [filtro, setFiltro] = useState('todas');
  const [busqueda, setBusqueda] = useState('');
  const [q, setQ] = useState('');
  const [orden, setOrden] = useState('alerta');
  const [lista, setLista] = useState([]);
  const [conteos, setConteos] = useState(CONTEO_VACIO);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [recarga, setRecarga] = useState(0);
  const [menuId, setMenuId] = useState(null);
  const [hojaId, setHojaId] = useState(null); // móvil: orden cuyas acciones se muestran
  const [modal, setModal] = useState(null); // { accion, orden }
  const peticion = useRef(0);

  // La búsqueda se envía al servidor con un pequeño retardo
  useEffect(() => {
    const t = setTimeout(() => setQ(busqueda.trim()), 350);
    return () => clearTimeout(t);
  }, [busqueda]);

  const filtros = tab === 'cerradas' ? FILTROS_CIERRE : tab === 'canceladas' ? [] : FILTROS_VALORACION;

  const cargar = useCallback(async () => {
    const n = ++peticion.current;
    setCargando(true);
    setError('');
    try {
      const params = { grupo: tab, q };
      if (tab === 'taller' || tab === 'fuera') params.valoracion = filtro;
      if (tab === 'cerradas') params.cierre = filtro;
      const [datos, cuentas] = await Promise.all([ordenService.getListaOrdenes(params), ordenService.getConteos({ q })]);
      if (n !== peticion.current) return; // llegó una respuesta más nueva
      setLista(datos);
      setConteos({ ...CONTEO_VACIO, ...cuentas });
    } catch (e) {
      if (n !== peticion.current) return;
      setError(e.message || 'No se pudo cargar la lista de órdenes.');
    } finally {
      if (n === peticion.current) setCargando(false);
    }
  }, [tab, filtro, q]);

  useEffect(() => {
    cargar();
  }, [cargar, recarga]);

  // Escape cierra el menú de acciones
  useEffect(() => {
    if (menuId == null) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuId(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuId]);

  const irATab = (id) => {
    setTab(id);
    setFiltro('todas');
    setMenuId(null);
  };

  const visibles = useMemo(() => {
    const copia = [...lista];
    if (orden === 'reciente') copia.sort((a, b) => b.id - a.id);
    else if (orden === 'entrega') {
      const t = (o) => (o.fechaEntregaEstimada ? new Date(o.fechaEntregaEstimada).getTime() : Number.MAX_SAFE_INTEGER);
      copia.sort((a, b) => t(a) - t(b) || b.id - a.id);
    }
    return copia;
  }, [lista, orden]);

  const conteoTab = (id) => conteos[id] ?? 0;
  const conteoFiltro = (id) => {
    if (tab === 'cerradas') {
      const c = conteos.cierre || {};
      return id === 'todas' ? conteos.cerradas : id === 'entregadas' ? c.entregadas : c.sinEntrega;
    }
    const v = valoracionDe(conteos, tab);
    return id === 'todas' ? v.valoradas + v.noValoradas : id === 'valoradas' ? v.valoradas : v.noValoradas;
  };

  const elegirAccion = (orden0, id) => {
    setMenuId(null);
    setHojaId(null);
    if (id === 'ficha') {
      navigate(`/ficha/${orden0.id}`);
      return;
    }
    const mapa = { editar: 'editar', observacion: 'observacion', entregar: 'entregar', cerrar: 'cerrar', garantia: 'garantia', cancelar: 'cancelar', reactivar: 'reactivar' };
    if (mapa[id]) setModal({ accion: mapa[id], orden: orden0 });
  };

  const alHacer = (mensaje, extra = {}) => {
    setModal(null);
    toast.mostrar(mensaje, { tipo: extra.tono || 'exito', duracion: 5000 });
    if (extra.irAFicha && extra.orden) {
      navigate(`/ficha/${extra.orden.id}`);
      return;
    }
    setRecarga((n) => n + 1);
  };

  // Estado vacío (sin resultados de la búsqueda, sin órdenes en la pestaña o sin coincidencias con el filtro)
  const hayBusqueda = q.length >= 2;
  const otra = TABS.find((t) => t.id !== tab && conteoTab(t.id) > 0);
  let vacio = null;
  if (hayBusqueda && !lista.length && filtro === 'todas') {
    vacio = {
      titulo: `Sin resultados para “${q}”`,
      texto: 'Busca por placa, número de OT, nombre o documento del cliente.',
      enlace: otra
        ? { label: `VER ${conteoTab(otra.id)} EN ${otra.label.toUpperCase()}`, onClick: () => irATab(otra.id) }
        : { label: 'LIMPIAR BÚSQUEDA', onClick: () => setBusqueda('') },
    };
  } else if (!lista.length && filtro === 'todas') {
    const [titulo, texto] = TEXTO_VACIO[tab];
    vacio = { titulo, texto, nuevaOrden: tab === 'taller' && !hayBusqueda };
  } else if (!lista.length) {
    vacio = {
      titulo: `Ninguna orden ${ETIQUETA_FILTRO_VACIO[filtro] || ''} en esta pestaña`.replace('  ', ' '),
      texto: 'Cambia el filtro para ver el resto.',
      enlace: { label: 'VER TODAS', onClick: () => setFiltro('todas') },
    };
  }

  const tabActual = TABS.find((t) => t.id === tab);
  const ordenHoja = hojaId != null ? lista.find((o) => o.id === hojaId) : null;
  const textoConteo = `${visibles.length} ${visibles.length === 1 ? 'ORDEN' : 'ÓRDENES'} · ${tabActual.label.toUpperCase()}`;

  const cajaBusqueda = (
    <div className="ord-busca">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
      <input
        type="search"
        aria-label="Buscar órdenes"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder={esMovil ? 'Placa, OT, cliente o cédula' : 'Placa, OT, nombre o documento'}
        autoComplete="off"
      />
      {busqueda && (
        <button type="button" className="ord-busca-limpiar" aria-label="Limpiar búsqueda" onClick={() => setBusqueda('')}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      )}
    </div>
  );

  const selectorOrden = (
    <label className="ord-orden">
      <span className="ord-orden-lbl">ORDENAR</span>
      <select value={orden} onChange={(e) => setOrden(e.target.value)} aria-label="Ordenar">
        <option value="alerta">Por alerta</option>
        <option value="reciente">Más reciente</option>
        <option value="entrega">Fecha estimada de entrega</option>
      </select>
    </label>
  );

  const pestanas = (
    <div className="ord-tabs" role="group" aria-label="Estado de las órdenes">
      {TABS.map((t, i) => (
        <React.Fragment key={t.id}>
          {i === 3 && !esMovil && <span className="ord-tabs-sep" aria-hidden="true" />}
          <button
            type="button"
            aria-pressed={tab === t.id}
            className={`ord-tab ord-tab-${t.dot}${tab === t.id ? ' is-activa' : ''}${i === 3 ? ' is-secundaria' : ''}`}
            onClick={() => irATab(t.id)}
          >
            {!esMovil && <span className="ord-tab-dot" aria-hidden="true" />}
            <span>{esMovil ? t.corto : t.label}</span>
            <span className="ord-tab-n">{conteoTab(t.id)}</span>
          </button>
        </React.Fragment>
      ))}
    </div>
  );

  const chipsFiltro =
    filtros.length > 0 ? (
      <div className="ord-filtro" role="group" aria-label={tab === 'cerradas' ? 'Filtro de cierre' : 'Filtro de valoración'}>
        {!esMovil && <span className="ord-filtro-lbl">{tab === 'cerradas' ? 'CIERRE' : 'VALORACIÓN'}</span>}
        <div className="ord-chips">
          {filtros.map((f) => (
            <button key={f.id} type="button" className={`ord-chip${filtro === f.id ? ' is-activo' : ''}`} aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)}>
              <span>{f.label}</span>
              <span className="ord-chip-n">{conteoFiltro(f.id)}</span>
            </button>
          ))}
        </div>
      </div>
    ) : null;

  const contenido = (() => {
    if (error) {
      return (
        <div role="alert" className="ord-error">
          <span>
            <strong>No se pudo cargar la lista de órdenes.</strong> Revisa la conexión a internet e inténtalo de nuevo.
          </span>
          <Button variant="outline" size="sm" className="ord-btn-peligro" onClick={() => setRecarga((n) => n + 1)}>
            REINTENTAR
          </Button>
        </div>
      );
    }
    if (cargando && !lista.length) {
      return (
        <div className="ord-cargando" aria-busy="true">
          <div className="ord-cargando-cab">
            <span className="grc-spinner" aria-hidden="true" />
            <span className="grc-mono grc-muted">CARGANDO ÓRDENES</span>
          </div>
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="ord-skel">
              <span />
              <span />
              <span />
            </div>
          ))}
        </div>
      );
    }
    if (vacio) {
      return (
        <div>
          <EmptyState
            icon="hoja"
            titulo={vacio.titulo}
            texto={vacio.texto}
            accion={vacio.nuevaOrden ? { label: 'NUEVA ORDEN', onClick: () => navigate('/nueva-orden') } : undefined}
          />
          {vacio.enlace && (
            <div className="ord-vacio-enlace">
              <button type="button" className="ord-enlace" onClick={vacio.enlace.onClick}>
                {vacio.enlace.label}
              </button>
            </div>
          )}
        </div>
      );
    }
    if (esMovil) {
      return (
        <div className="ord-cards">
          {visibles.map((o) => (
            <TarjetaMovil key={o.id} o={o} onAbrir={() => navigate(`/ficha/${o.id}`)} onMenu={() => setHojaId(o.id)} />
          ))}
        </div>
      );
    }
    return (
      <div className="ord-tabla-caja">
        {menuId != null && <div className="ord-menu-fondo" onClick={() => setMenuId(null)} aria-hidden="true" />}
        <table className="ord-tabla">
          <thead>
            <tr>
              <th scope="col">Orden</th>
              <th scope="col">Placa · vehículo</th>
              <th scope="col">Cliente</th>
              <th scope="col">Etapa · técnico</th>
              <th scope="col">Días</th>
              <th scope="col">Entrega est.</th>
              <th scope="col">Valoración</th>
              <th scope="col">Alerta</th>
              <th scope="col">
                <span className="grc-visually-hidden">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((o) => (
              <FilaTabla
                key={o.id}
                o={o}
                rol={rol}
                menuAbierto={menuId === o.id}
                onMenu={() => setMenuId(menuId === o.id ? null : o.id)}
                onElegir={(id) => elegirAccion(o, id)}
                onAbrir={() => navigate(`/ficha/${o.id}`)}
              />
            ))}
          </tbody>
        </table>
      </div>
    );
  })();

  return (
    <div className="ord-page">
      <div className="ord-barra-superior">
        {pestanas}
        {!esMovil && (
          <div className="ord-herramientas">
            {cajaBusqueda}
            {selectorOrden}
          </div>
        )}
      </div>

      {esMovil && (
        <div className="ord-movil-busca">
          {cajaBusqueda}
          <button type="button" className="ord-movil-nueva" aria-label="Nueva orden" onClick={() => navigate('/nueva-orden')}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </div>
      )}

      <div className="ord-subbarra">
        {chipsFiltro}
        {!esMovil && (
          <span className="ord-conteo" aria-live="polite">
            {textoConteo}
          </span>
        )}
      </div>
      {esMovil && (
        <div className="ord-movil-meta">
          <span className="ord-conteo" aria-live="polite">
            {textoConteo}
          </span>
          {selectorOrden}
        </div>
      )}

      {contenido}

      {esMovil && ordenHoja && (
        <BottomSheet
          open
          onClose={() => setHojaId(null)}
          title={`OT ${ordenHoja.id} · ${fmtPlaca(ordenHoja.placa)}`}
          subtitle={`${ordenHoja.vehiculo.marca || ''} ${ordenHoja.vehiculo.modelo || ''} · ${ordenHoja.cliente.nombre}`.trim()}
          footer={
            <Button variant="outline" onClick={() => setHojaId(null)}>
              CERRAR
            </Button>
          }
        >
          <ListaAcciones acciones={accionesDe(ordenHoja, rol)} onElegir={(id) => elegirAccion(ordenHoja, id)} variante="hoja" idBase={`ord-hoja-${ordenHoja.id}`} />
        </BottomSheet>
      )}

      {modal && <ModalesOrden accion={modal.accion} orden={modal.orden} onClose={() => setModal(null)} onHecho={alHacer} />}
    </div>
  );
}
