// Campo de fecha con calendario desplegable. Deshabilita pasadas, domingos, festivos, días cerrados y sin atención.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { fechaCampo } from '../../utils/formCita';
import { aFecha, aISO, describirDia, hoyISO, motivoDiaTexto, sumarDias } from '../../utils/agenda';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const SEMANA = ['LU', 'MA', 'MI', 'JU', 'VI', 'SA', 'DO'];
export default function FechaCalendario({ id, value, onChange, calendario, asegurarAnio, invalido, describedBy }) {
  const hoy = hoyISO();
  const [abierto, setAbierto] = useState(false);
  const [mes, setMes] = useState((value || hoy).slice(0, 7)); // YYYY-MM
  const [foco, setFoco] = useState(value || hoy);
  const raiz = useRef(null);
  const boton = useRef(null);

  const estado = (iso) => {
    if (iso < hoy) return { off: true, motivo: 'Fecha pasada' };
    const d = describirDia(iso, calendario);
    return d.habil ? { off: false } : { off: true, motivo: motivoDiaTexto(d) };
  };

  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => raiz.current && !raiz.current.contains(e.target) && setAbierto(false);
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, [abierto]);

  useEffect(() => {
    if (abierto && asegurarAnio) asegurarAnio(`${mes}-01`);
  }, [abierto, mes, asegurarAnio]);

  // Lleva el foco al día activo cuando se abre o se navega con teclado
  useEffect(() => {
    if (!abierto || !raiz.current) return;
    const el = raiz.current.querySelector(`[data-dia="${foco}"]`);
    if (el) el.focus();
  }, [abierto, foco, mes]);

  const celdas = useMemo(() => {
    const [a, m] = mes.split('-').map(Number);
    const primero = new Date(a, m - 1, 1);
    const offset = (primero.getDay() + 6) % 7; // lunes primero
    const inicio = sumarDias(aISO(primero), -offset);
    return Array.from({ length: 42 }, (_, i) => sumarDias(inicio, i));
  }, [mes]);

  const irMes = (n) => {
    const [a, m] = mes.split('-').map(Number);
    const d = new Date(a, m - 1 + n, 1);
    setMes(aISO(d).slice(0, 7));
  };
  const mover = (iso) => {
    setFoco(iso);
    setMes(iso.slice(0, 7));
  };
  const elegir = (iso) => {
    if (estado(iso).off) return;
    onChange(iso);
    setAbierto(false);
    if (boton.current) boton.current.focus();
  };
  const abrir = () => {
    const base = value || hoy;
    setMes(base.slice(0, 7));
    setFoco(base);
    setAbierto(true);
  };

  const teclas = (e, iso) => {
    const pasos = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (pasos[e.key]) {
      e.preventDefault();
      mover(sumarDias(iso, pasos[e.key]));
    } else if (e.key === 'PageDown' || e.key === 'PageUp') {
      e.preventDefault();
      const d = aFecha(iso);
      d.setMonth(d.getMonth() + (e.key === 'PageDown' ? 1 : -1));
      mover(aISO(d));
    }
  };
  const alTeclado = (e) => {
    if (e.key === 'Escape' && abierto) {
      e.stopPropagation();
      setAbierto(false);
      if (boton.current) boton.current.focus();
    }
  };

  const [anio, mm] = mes.split('-').map(Number);
  return (
    <div className="agenda-cal" ref={raiz} onKeyDown={alTeclado}>
      <button
        ref={boton}
        id={id}
        type="button"
        className={`agenda-cal-campo${value ? '' : ' is-vacio'}`}
        aria-haspopup="dialog"
        aria-expanded={abierto}
        aria-invalid={invalido || undefined}
        aria-describedby={describedBy}
        onClick={() => (abierto ? setAbierto(false) : abrir())}
      >
        <span>{value ? fechaCampo(value) : 'Elige la fecha'}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      </button>
      {abierto && (
        <div className="agenda-cal-pop" role="dialog" aria-label="Calendario">
          <div className="agenda-cal-cab">
            <button type="button" className="agenda-cal-flecha" aria-label="Mes anterior" onClick={() => irMes(-1)}>‹</button>
            <span className="agenda-cal-mes" aria-live="polite">{MESES[mm - 1]} de {anio}</span>
            <button type="button" className="agenda-cal-flecha" aria-label="Mes siguiente" onClick={() => irMes(1)}>›</button>
          </div>
          <div className="agenda-cal-grid" role="grid" aria-label={`${MESES[mm - 1]} de ${anio}`}>
            {SEMANA.map((s) => <div key={s} className="agenda-cal-dow" role="columnheader">{s}</div>)}
            {celdas.map((iso) => {
              const e = estado(iso);
              const fuera = iso.slice(0, 7) !== mes;
              const dia = Number(iso.slice(8));
              return (
                <button
                  key={iso}
                  type="button"
                  role="gridcell"
                  data-dia={iso}
                  tabIndex={iso === foco ? 0 : -1}
                  disabled={e.off}
                  title={e.off ? e.motivo : undefined}
                  aria-label={`${fechaCampo(iso)}${e.off ? `, no disponible: ${e.motivo}` : ''}`}
                  aria-selected={iso === value}
                  className={`agenda-cal-dia${iso === value ? ' is-sel' : ''}${iso === hoy ? ' is-hoy' : ''}${fuera ? ' is-fuera' : ''}`}
                  onClick={() => elegir(iso)}
                  onKeyDown={(ev) => teclas(ev, iso)}
                >
                  {dia}
                </button>
              );
            })}
          </div>
          <div className="agenda-cal-pie">
            <button type="button" className="agenda-enlace" onClick={() => setAbierto(false)}>CERRAR</button>
            <button type="button" className="agenda-enlace" disabled={estado(hoy).off} onClick={() => elegir(hoy)}>HOY</button>
          </div>
        </div>
      )}
    </div>
  );
}
