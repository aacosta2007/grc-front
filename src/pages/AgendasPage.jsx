import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as agendaService from '../services/agendaService';
import { Alert, Button, Spinner } from '../components/ui';
import { ActionBar, SkeletonCard, useToast } from '../components/mobile';
import { CitaTarjeta, IconoCalendario } from '../components/agenda/agendaUi';
import CitaGestor from '../components/agenda/CitaGestor';
import AgendarCitaModal from '../components/agenda/AgendarCitaModal';
import useCalendarioAgenda from '../hooks/useCalendarioAgenda';
import { useEsMovil } from '../hooks/useMediaQuery';
import { ESTADOS_CITA, TIPOS_CITA, TIPOS_CITA_LISTA } from '../utils/constants';
import {
  agruparCitas, aFecha, cuandoTexto, DOW_CORTO, diaDelMesTexto, diasDeSemana, estadoVisible, fechaCortaDia, hoyISO, lunesDe,
  motivoDiaTexto, pasaFiltros, rangoTexto, resumenSemana, sumarDias,
} from '../utils/agenda';
import { fmtPlaca } from '../utils/format';
import '../styles/Agendas.css';

const ESTADOS_CHIPS = [
  ['TODOS', 'Todos'],
  ['PROGRAMADA', 'Programadas'],
  ['VENCIDA', 'Vencidas'],
  ['CUMPLIDA', 'Cumplidas'],
  ['CANCELADA', 'Canceladas'],
  ['NO_ASISTIO', 'No asistió'],
];

const DEBOUNCE_MS = 300;

// Chip desplegable "RESPONSABLE: TODOS ▾" con el mismo estilo de los demás chips
function ChipResponsable({ valor, onChange, responsables }) {
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef(null);
  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => raiz.current && !raiz.current.contains(e.target) && setAbierto(false);
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, [abierto]);
  const opciones = [['TODOS', 'Todos'], ['NINGUNO', 'Sin asignar'], ...responsables];
  const actual = (opciones.find(([id]) => id === valor) || opciones[0])[1];
  const elegir = (id) => {
    onChange(id);
    setAbierto(false);
  };
  return (
    <div className="agenda-resp" ref={raiz} onKeyDown={(e) => e.key === 'Escape' && setAbierto(false)}>
      <button type="button" className={`agenda-chip${valor !== 'TODOS' ? ' is-activo' : ''}`} aria-haspopup="listbox" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}>
        RESPONSABLE: {actual} <span aria-hidden="true">▾</span>
      </button>
      {abierto && (
        <ul className="agenda-resp-menu" role="listbox" aria-label="Responsable">
          {opciones.map(([id, nombre]) => (
            <li key={id} role="option" aria-selected={id === valor}>
              <button type="button" className={id === valor ? 'is-sel' : ''} onClick={() => elegir(id)}>{nombre}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Chip({ activo, onClick, children, color, vencida }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      className={`agenda-chip${activo ? ' is-activo' : ''}${vencida && !activo ? ' is-vencida' : ''}`}
      onClick={onClick}
    >
      {color && <span className="agenda-chip-barra" style={{ background: color }} aria-hidden="true" />}
      {children}
    </button>
  );
}

const fechaResultado = (c) => `${fechaCortaDia(c.fecha)} · ${cuandoTexto(c).toUpperCase()}`;

function ResultadoBusqueda({ cita, onElegir }) {
  const t = TIPOS_CITA[cita.tipo];
  const e = ESTADOS_CITA[estadoVisible(cita)];
  return (
    <button type="button" className="agenda-resultado" style={{ '--tipo': t.color }} onClick={() => onElegir(cita)}>
      <span className="agenda-resultado-barra" aria-hidden="true" />
      <span className="agenda-resultado-textos">
        <span className="agenda-resultado-linea">
          <span className="grc-placa">{fmtPlaca(cita.placa)}</span>
          <span className="agenda-card-tipo">{t.corto}</span>
        </span>
        <span className="agenda-resultado-sub">{cita.nombreCliente} · {cita.marca} {cita.modelo}</span>
      </span>
      <span className="agenda-resultado-der">
        <span className="grc-mono">{fechaResultado(cita)}</span>
        <span className="agenda-estado" style={{ color: e.color, borderColor: e.color }}>{e.label}</span>
      </span>
    </button>
  );
}

export default function AgendasPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const esMovil = useEsMovil();
  const { calendario, asegurarAnio } = useCalendarioAgenda();
  const hoy = hoyISO();

  const [semana, setSemana] = useState(lunesDe(hoy));
  const [diaSel, setDiaSel] = useState(hoy);
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [fTipo, setFTipo] = useState('TODOS');
  const [fEstado, setFEstado] = useState('TODOS');
  const [fResp, setFResp] = useState('TODOS');
  const [q, setQ] = useState('');
  const [resultados, setResultados] = useState(null); // null = sin búsqueda
  const [buscando, setBuscando] = useState(false);
  const [errorBusqueda, setErrorBusqueda] = useState('');
  const [resaltada, setResaltada] = useState(null);
  const [citaAbierta, setCitaAbierta] = useState(null);
  const [agendar, setAgendar] = useState(null); // { fecha }
  const refResaltada = useRef(null);

  // Semana cargada (se ignora la respuesta si ya cambió la semana)
  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setError('');
    agendaService
      .getAgenda({ desde: semana, hasta: sumarDias(semana, 6) })
      .then((r) => vigente && setDatos(r))
      .catch((e) => {
        if (!vigente) return;
        setError(e.message || 'No se pudo cargar la agenda.');
        setDatos(null);
      })
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [semana, version]);

  // Buscador con debounce (todas las fechas)
  useEffect(() => {
    const texto = q.trim();
    if (texto.length < 2) {
      setResultados(null);
      setErrorBusqueda('');
      return undefined;
    }
    let vigente = true;
    setBuscando(true);
    const t = setTimeout(() => {
      agendaService
        .buscarCitas(texto)
        .then((l) => {
          if (!vigente) return;
          setResultados(l);
          setErrorBusqueda('');
        })
        .catch((e) => vigente && setErrorBusqueda(e.message || 'No se pudo buscar.'))
        .finally(() => vigente && setBuscando(false));
    }, DEBOUNCE_MS);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [q]);

  // Lleva la cita resaltada a la vista cuando la semana ya cargó
  useEffect(() => {
    if (!resaltada || cargando) return;
    const el = refResaltada.current && refResaltada.current.querySelector(`[data-cita="${resaltada}"]`);
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [resaltada, cargando, datos, diaSel]);

  const dias = useMemo(() => {
    const porFecha = Object.fromEntries(((datos && datos.dias) || []).map((d) => [d.fecha, d]));
    return diasDeSemana(semana).map((fecha) => porFecha[fecha] || { fecha, habil: true, citas: [], horaApertura: null, horaCierre: null });
  }, [datos, semana]);
  const citasSemana = useMemo(() => dias.flatMap((d) => d.citas), [dias]);
  const resumen = resumenSemana(citasSemana);
  const responsables = useMemo(() => {
    const m = new Map();
    citasSemana.forEach((c) => c.idTecnico && m.set(String(c.idTecnico), c.nombreTecnico));
    return [...m.entries()];
  }, [citasSemana]);

  const filtros = { tipo: fTipo, estado: fEstado, responsable: fResp };
  const conteoTipo = (k) => citasSemana.filter((c) => pasaFiltros(c, { estado: fEstado, responsable: fResp, tipo: k })).length;
  const conteoEstado = (id) => citasSemana.filter((c) => pasaFiltros(c, { tipo: fTipo, responsable: fResp, estado: id })).length;

  const irSemana = (lunes, dia) => {
    setSemana(lunes);
    setDiaSel(dia || lunes);
  };
  const mover = (n) => irSemana(sumarDias(semana, 7 * n), sumarDias(diaSel, 7 * n));
  const irHoy = () => irSemana(lunesDe(hoy), hoy);

  const elegirResultado = (c) => {
    setQ('');
    setResultados(null);
    setFTipo('TODOS');
    setFEstado('TODOS');
    setFResp('TODOS');
    irSemana(lunesDe(c.fecha), c.fecha);
    setResaltada(c.idCita);
  };

  const refrescar = () => setVersion((v) => v + 1);

  const alCambiar = (cita, mensaje) => {
    setCitaAbierta(null);
    if (mensaje) toast.mostrar(mensaje, { tipo: 'exito' });
    setResaltada(cita.idCita);
    irSemana(lunesDe(cita.fecha), cita.fecha);
    refrescar();
  };

  const alCrear = (cita) => {
    setAgendar(null);
    toast.mostrar('Cita agendada.', { tipo: 'exito' });
    setResaltada(cita.idCita);
    irSemana(lunesDe(cita.fecha), cita.fecha);
    refrescar();
  };

  const abrirAgendar = (fecha) => setAgendar({ fecha: fecha && fecha >= hoy ? fecha : hoy });
  const verOrden = (c) => navigate(`/ficha/${c.idOrden}`);

  const mostrandoBusqueda = resultados !== null && q.trim().length >= 2;

  const resumenEl = (corto) => (
    <div className="agenda-resumen-semana">
      <span className="agenda-resumen-total">{corto ? `SEMANA · ${resumen.total}` : `${resumen.total} CITAS`}</span>
      {resumen.porTipo.map((t) => (
        <span key={t.tipo} className="agenda-resumen-tipo">
          <span className="agenda-chip-barra" style={{ background: TIPOS_CITA[t.tipo].color }} aria-hidden="true" />
          {t.n} {corto ? TIPOS_CITA[t.tipo].mini : TIPOS_CITA[t.tipo].corto}
        </span>
      ))}
      {resumen.vencidas > 0 && (
        <span className="agenda-resumen-venc">
          <span className="agenda-punto-rojo" aria-hidden="true" />
          {resumen.vencidas} {resumen.vencidas === 1 ? 'VENCIDA' : 'VENCIDAS'}
        </span>
      )}
    </div>
  );

  const buscador = (
    <div className="agenda-buscador">
      <div className="agenda-buscador-caja">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          type="search"
          aria-label="Buscar citas"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={esMovil ? 'Placa, cliente o documento' : 'Buscar por placa, cliente o documento'}
        />
        {q && (
          <button type="button" aria-label="Limpiar búsqueda" className="agenda-buscador-x" onClick={() => setQ('')}>
            ×
          </button>
        )}
      </div>
      {!esMovil && q.trim().length >= 2 && (
        <div className="agenda-resultados" role="region" aria-label="Resultados de la búsqueda">
          <div className="agenda-resultados-cab grc-mono">
            {buscando ? 'BUSCANDO…' : `${(resultados || []).length} ${(resultados || []).length === 1 ? 'CITA ENCONTRADA' : 'CITAS ENCONTRADAS'} · TODAS LAS FECHAS`}
          </div>
          {errorBusqueda && <div className="agenda-ayuda is-error" style={{ padding: '0 14px 12px' }}>{errorBusqueda}</div>}
          {(resultados || []).map((c) => <ResultadoBusqueda key={c.idCita} cita={c} onElegir={elegirResultado} />)}
          {!buscando && resultados && resultados.length === 0 && (
            <div className="agenda-resultados-vacio">No hay citas para «{q}». Prueba con la placa completa o el documento.</div>
          )}
        </div>
      )}
    </div>
  );

  const filtrosEl = (
    <div className="agenda-filtros">
      <div className="agenda-filtros-grupo" role="group" aria-label="Filtrar por tipo de cita">
        <span className="agenda-filtros-titulo">TIPO</span>
        <Chip activo={fTipo === 'TODOS'} onClick={() => setFTipo('TODOS')}>
          Todas <span className="agenda-chip-n">{conteoTipo('TODOS')}</span>
        </Chip>
        {TIPOS_CITA_LISTA.map((t) => (
          <Chip key={t.id} activo={fTipo === t.id} color={t.color} onClick={() => setFTipo(fTipo === t.id ? 'TODOS' : t.id)}>
            {t.corto} <span className="agenda-chip-n">{conteoTipo(t.id)}</span>
          </Chip>
        ))}
      </div>
      <span className="agenda-filtros-sep" aria-hidden="true" />
      <div className="agenda-filtros-grupo" role="group" aria-label="Filtrar por estado">
        <span className="agenda-filtros-titulo">ESTADO</span>
        {ESTADOS_CHIPS.map(([id, label]) => (
          <Chip
            key={id}
            activo={fEstado === id}
            vencida={id === 'VENCIDA'}
            onClick={() => setFEstado(fEstado === id && id !== 'TODOS' ? 'TODOS' : id)}
          >
            {label} {id !== 'TODOS' && <span className="agenda-chip-n">{conteoEstado(id)}</span>}
          </Chip>
        ))}
      </div>
      <ChipResponsable valor={fResp} onChange={setFResp} responsables={responsables} />
    </div>
  );

  const cabeceraDia = (d) => {
    const f = aFecha(d.fecha);
    const todas = d.citas;
    const lista = todas.filter((c) => pasaFiltros(c, filtros));
    const venc = todas.filter((c) => estadoVisible(c) === 'VENCIDA').length;
    return { f, todas, lista, venc };
  };

  const horarioTxt = (d) => (d.habil && d.horaApertura ? `${d.horaApertura}–${d.horaCierre}` : motivoDiaTexto(d));

  const columnaDia = (d) => {
    const { f, todas, lista, venc } = cabeceraDia(d);
    const esHoy = d.fecha === hoy;
    return (
      <section
        key={d.fecha}
        className={`agenda-dia${esHoy ? ' is-hoy' : ''}${d.habil ? '' : ' is-no-habil'}`}
        aria-label={`${diaDelMesTexto(d.fecha)}${esHoy ? ', hoy' : ''}`}
      >
        <div className="agenda-dia-barra" aria-hidden="true" />
        <div className="agenda-dia-cab">
          <div>
            <div className="agenda-dia-dow">{DOW_CORTO[f.getDay()]}</div>
            <div className="agenda-dia-num">{String(f.getDate()).padStart(2, '0')}</div>
          </div>
          <div className="agenda-dia-meta">
            {esHoy && <span className="agenda-hoy">HOY</span>}
            <span>{lista.length} {lista.length === 1 ? 'CITA' : 'CITAS'}</span>
            {venc > 0 && <span className="agenda-venc-txt">{venc} VENC.</span>}
          </div>
        </div>
        <div className={`agenda-dia-horario${d.habil ? '' : ' is-no-habil'}`}>{horarioTxt(d)}</div>
        {lista.length === 0 && (
          <div className="agenda-dia-vacio">{todas.length ? 'SIN RESULTADOS' : 'SIN CITAS'}</div>
        )}
        {agruparCitas(lista).map((g) => (
          <div key={g.clave} className="agenda-grupo">
            {g.etiqueta && <div className="agenda-grupo-et"><span>{g.etiqueta}</span><span className="agenda-grupo-linea" /></div>}
            {g.citas.map((c) => (
              <CitaTarjeta key={c.idCita} cita={c} resaltada={resaltada === c.idCita} onAbrir={setCitaAbierta} />
            ))}
          </div>
        ))}
      </section>
    );
  };

  // Una sola fila deslizable: tipos y estados (sin "Todas"/"Todos"; tocar uno activo lo desactiva) + responsable
  const chipsMovilEl = (
    <div className="agenda-chips-movil" role="group" aria-label="Filtros">
      {TIPOS_CITA_LISTA.map((t) => (
        <Chip key={t.id} activo={fTipo === t.id} color={t.color} onClick={() => setFTipo(fTipo === t.id ? 'TODOS' : t.id)}>
          {t.corto} <span className="agenda-chip-n">{conteoTipo(t.id)}</span>
        </Chip>
      ))}
      {ESTADOS_CHIPS.filter(([id]) => id !== 'TODOS' && id !== 'NO_ASISTIO').map(([id, label]) => (
        <Chip key={id} activo={fEstado === id} vencida={id === 'VENCIDA'} onClick={() => setFEstado(fEstado === id ? 'TODOS' : id)}>
          {label} <span className="agenda-chip-n">{conteoEstado(id)}</span>
        </Chip>
      ))}
      <ChipResponsable valor={fResp} onChange={setFResp} responsables={responsables} />
    </div>
  );

  const diaActivo = dias.find((d) => d.fecha === diaSel) || dias[0];

  const vistaMovil = () => {
    const { lista, todas } = cabeceraDia(diaActivo);
    const motivo = diaActivo.habil ? '' : motivoDiaTexto(diaActivo);
    return (
      <>
        <div className="agenda-dias-tira" role="group" aria-label="Días de la semana">
          {dias.map((d) => {
            const c = cabeceraDia(d);
            const sel = d.fecha === diaSel;
            return (
              <button
                key={d.fecha}
                type="button"
                aria-pressed={sel}
                aria-label={`${diaDelMesTexto(d.fecha)}, ${c.lista.length} citas${c.venc ? `, ${c.venc} vencidas` : ''}${d.habil ? '' : `, ${motivoDiaTexto(d)}`}`}
                className={`agenda-dia-pill${sel ? ' is-sel' : ''}${d.fecha === hoy ? ' is-hoy' : ''}${d.habil ? '' : ' is-no-habil'}${c.lista.length ? '' : ' is-cero'}`}
                onClick={() => setDiaSel(d.fecha)}
              >
                <span className="agenda-dia-pill-dow">{DOW_CORTO[c.f.getDay()]}</span>
                <span className="agenda-dia-pill-num">{String(c.f.getDate()).padStart(2, '0')}</span>
                <span className="agenda-dia-pill-n">{c.lista.length}</span>
                {c.venc > 0 && <span className="agenda-dia-pill-venc" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        {resumenEl(true)}
        {chipsMovilEl}
        <div className="agenda-dia-titulo">
          <span className="agenda-dia-titulo-txt">{diaSel === hoy ? 'HOY · ' : ''}{diaDelMesTexto(diaSel).toUpperCase()}</span>
          <span className="grc-mono grc-sub">{lista.length} {lista.length === 1 ? 'CITA' : 'CITAS'}</span>
        </div>
        {(motivo || diaActivo.habil) && <div className="agenda-dia-horario is-movil">{motivo || horarioTxt(diaActivo)}</div>}
        {lista.length === 0 && (
          <div className="agenda-vacio-movil">
            <IconoCalendario size={28} />
            <div className="agenda-vacio-txt">
              {todas.length
                ? 'Ninguna cita de este día coincide con los filtros.'
                : diaActivo.habil
                ? `No hay citas agendadas para el ${diaDelMesTexto(diaActivo.fecha)}.`
                : `${motivo}. No se agenda este día.`}
            </div>
            <button type="button" className="agenda-btn-vacio" disabled={!diaActivo.habil} onClick={() => abrirAgendar(diaSel)}>AGENDAR PARA ESTE DÍA</button>
          </div>
        )}
        {agruparCitas(lista).map((g) => (
          <div key={g.clave} className="agenda-grupo">
            {g.etiqueta && <div className="agenda-grupo-et"><span>{g.etiqueta}</span><span className="agenda-grupo-linea" /></div>}
            {g.citas.map((c) => (
              <CitaTarjeta key={c.idCita} variante="lista" cita={c} resaltada={resaltada === c.idCita} onAbrir={setCitaAbierta} />
            ))}
          </div>
        ))}
      </>
    );
  };

  const navegacionMovil = (
    <div className="agenda-nav-movil">
      <button type="button" className="agenda-nav-btn" aria-label="Semana anterior" onClick={() => mover(-1)}>‹</button>
      <h2 className="agenda-rango-movil" aria-live="polite">{rangoTexto(semana)}</h2>
      <button type="button" className="agenda-nav-btn" aria-label="Semana siguiente" onClick={() => mover(1)}>›</button>
      <button type="button" className="agenda-nav-hoy" onClick={irHoy}>HOY</button>
    </div>
  );

  const navegacion = (
    <div className="agenda-nav">
      <div className="agenda-nav-botones">
        <button type="button" className="agenda-nav-btn" aria-label="Semana anterior" onClick={() => mover(-1)}>‹</button>
        <button type="button" className="agenda-nav-hoy" onClick={irHoy}>HOY</button>
        <button type="button" className="agenda-nav-btn" aria-label="Semana siguiente" onClick={() => mover(1)}>›</button>
      </div>
      <div className="agenda-nav-rango">
        <h2 className="agenda-rango" aria-live="polite">{rangoTexto(semana)}</h2>
        {!esMovil && resumenEl(false)}
      </div>
    </div>
  );

  return (
    <div className="agenda-page" ref={refResaltada}>
      <div className="agenda-top">
        {esMovil ? (
          <>
            {buscador}
            {navegacionMovil}
          </>
        ) : (
          <>
            {navegacion}
            <div className="agenda-top-der">
              {buscador}
              <button type="button" className="agenda-btn-agendar" onClick={() => abrirAgendar(diaSel)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /><path d="M12 5v14" /></svg>
                AGENDAR CITA
              </button>
            </div>
          </>
        )}
      </div>

      {esMovil && mostrandoBusqueda ? (
        <div className="agenda-busqueda-movil">
          <div className="grc-mono grc-muted">
            {buscando ? 'BUSCANDO…' : `${resultados.length} ${resultados.length === 1 ? 'CITA ENCONTRADA' : 'CITAS ENCONTRADAS'} · TODAS LAS FECHAS`}
          </div>
          {errorBusqueda && <Alert type="error">{errorBusqueda}</Alert>}
          {resultados.map((c) => <ResultadoBusqueda key={c.idCita} cita={c} onElegir={elegirResultado} />)}
          {!buscando && resultados.length === 0 && <div className="agenda-vacio-movil">No hay citas para «{q}».</div>}
        </div>
      ) : (
        <>
          {!esMovil && filtrosEl}
          {error && <Alert type="error" style={{ marginTop: 14 }}>{error}</Alert>}
          {cargando && !datos && (esMovil ? <SkeletonCard lineas={4} label="Cargando la agenda…" /> : <Spinner label="CARGANDO AGENDA" />)}
          {error && (
            <Button variant="outline" onClick={refrescar} style={{ marginTop: 10 }}>REINTENTAR</Button>
          )}
          {!error && datos && (esMovil ? vistaMovil() : <div className={`agenda-semana${cargando ? ' is-cargando' : ''}`}>{dias.map(columnaDia)}</div>)}
          {!esMovil && !error && datos && resumen.total === 0 && !cargando && (
            <div className="agenda-ayuda" style={{ marginTop: 12 }}>No hay citas en esta semana. Usa «Agendar cita» para crear una.</div>
          )}
        </>
      )}

      {esMovil && (
        <ActionBar>
          <button type="button" className="agenda-btn-agendar agenda-btn-agendar--movil" onClick={() => abrirAgendar(diaSel)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /><path d="M12 5v14" /></svg>
            AGENDAR CITA
          </button>
        </ActionBar>
      )}

      {citaAbierta && (
        <CitaGestor
          key={`${citaAbierta.idCita}-${version}`}
          cita={citaAbierta}
          onCerrar={() => setCitaAbierta(null)}
          onCambio={alCambiar}
          onVerOrden={verOrden}
          calendario={calendario}
          asegurarAnio={asegurarAnio}
        />
      )}
      {agendar && (
        <AgendarCitaModal
          fechaInicial={agendar.fecha}
          onClose={() => setAgendar(null)}
          onCreada={alCrear}
          onVerCita={(c) => {
            setAgendar(null);
            setCitaAbierta(c);
          }}
          calendario={calendario}
          asegurarAnio={asegurarAnio}
        />
      )}
    </div>
  );
}
