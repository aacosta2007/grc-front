import { useCallback, useEffect, useRef, useState } from 'react';
import * as agendaService from '../services/agendaService';
import { hoyISO } from '../utils/agenda';

// Horario semanal, días cerrados (desde hoy) y festivos del taller, para validar fechas al agendar.
// calendario = { horario, festivos: { 'YYYY-MM-DD': nombre }, diasCerrados: [{ fecha, motivo }] }
// asegurarAnio(anio) carga los festivos de otro año cuando el usuario elige una fecha de ese año.
export default function useCalendarioAgenda() {
  const [calendario, setCalendario] = useState({ horario: [], festivos: {}, diasCerrados: [] });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const anios = useRef(new Set());

  const cargarAnio = useCallback(async (anio) => {
    if (anios.current.has(anio)) return;
    anios.current.add(anio);
    try {
      const lista = await agendaService.getFestivos(anio);
      setCalendario((c) => ({ ...c, festivos: { ...c.festivos, ...Object.fromEntries(lista.map((f) => [f.fecha, f.nombre])) } }));
    } catch (e) {
      anios.current.delete(anio);
    }
  }, []);

  useEffect(() => {
    let vigente = true;
    const anio = Number(hoyISO().slice(0, 4));
    Promise.all([agendaService.getHorario(), agendaService.getDiasCerrados()])
      .then(([horario, diasCerrados]) => {
        if (vigente) setCalendario((c) => ({ ...c, horario, diasCerrados }));
      })
      .catch((e) => {
        if (vigente) setError(e.message || 'No se pudo cargar el horario de la agenda.');
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    cargarAnio(anio);
    cargarAnio(anio + 1);
    return () => {
      vigente = false;
    };
  }, [cargarAnio]);

  const asegurarAnio = useCallback((fecha) => {
    if (fecha && /^\d{4}/.test(fecha)) cargarAnio(Number(fecha.slice(0, 4)));
  }, [cargarAnio]);

  return { calendario, cargando, error, asegurarAnio };
}
