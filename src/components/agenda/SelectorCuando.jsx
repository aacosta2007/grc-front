// Fecha, hora (o franja), responsable y nota de una cita, con las reglas del calendario del taller.
// Se usa al agendar y al reagendar. El estado vive en el padre (formulario plano, ver formVacio).
import React, { useEffect, useState } from 'react';
import { Field } from '../ui';
import { Segmented } from '../mobile';
import FechaCalendario from './FechaCalendario';
import * as tecnicoService from '../../services/tecnicoService';
import { FRANJAS_CITA, NOTA_CITA_MAX, TIPOS_CITA } from '../../utils/constants';
import {
  describirDia, fechaHumana, franjasDisponibles, horaLegible, horasDisponibles, motivoDiaTexto,
} from '../../utils/agenda';
import { validarForm } from '../../utils/formCita';

const pad = (n) => String(n).padStart(2, '0');
const MINUTOS = Array.from({ length: 60 }, (_, i) => pad(i));

export default function SelectorCuando({ form, onChange, calendario, asegurarAnio, tipo, idBase = 'cita', etiquetaFecha = 'FECHA' }) {
  const [tecnicos, setTecnicos] = useState([]);
  const especialidad = TIPOS_CITA[tipo].especialidad;

  useEffect(() => {
    let vigente = true;
    tecnicoService
      .getTecnicosPorEspecialidad(especialidad)
      .then((lista) => vigente && setTecnicos(lista))
      .catch(() => vigente && setTecnicos([]));
    return () => {
      vigente = false;
    };
  }, [especialidad]);

  useEffect(() => {
    if (asegurarAnio) asegurarAnio(form.fecha);
  }, [form.fecha, asegurarAnio]);

  const set = (campo, valor) => onChange({ ...form, [campo]: valor });
  const dia = form.fecha ? describirDia(form.fecha, calendario) : null;
  const val = validarForm(form, calendario);
  const errorFecha = form.fecha && !val.ok ? val.mensaje : '';
  const franjas = form.fecha ? franjasDisponibles(form.fecha, calendario) : ['MANANA', 'TARDE', 'DIA'];
  const [hh, mm] = (form.hora || '').split(':');
  const horas = form.fecha ? horasDisponibles(form.fecha, calendario) : horasDisponibles('', { horario: [] });

  const cambiarModo = (modo) => {
    if (modo === 'hora' && !form.hora) {
      const primera = horas[0] ?? 8;
      onChange({ ...form, modo, hora: `${pad(primera)}:00` });
    } else onChange({ ...form, modo });
  };
  const setHora = (h, m) => set('hora', `${h || pad(horas[0] ?? 8)}:${m || '00'}`);

  let infoDia = '';
  if (dia && !errorFecha) {
    infoDia = dia.habil ? `${fechaHumana(form.fecha)} · atiende ${dia.horaApertura}–${dia.horaCierre}` : motivoDiaTexto(dia);
  }

  return (
    <>
      <Field label={etiquetaFecha} htmlFor={`${idBase}-fecha`} style={{ marginTop: 16 }}>
        <FechaCalendario
          id={`${idBase}-fecha`}
          value={form.fecha}
          onChange={(v) => set('fecha', v)}
          calendario={calendario}
          asegurarAnio={asegurarAnio}
          invalido={!!errorFecha}
          describedBy={`${idBase}-fecha-info`}
        />
        <div id={`${idBase}-fecha-info`} className={`agenda-ayuda${errorFecha ? ' is-error' : ''}`} role={errorFecha ? 'alert' : undefined}>
          {errorFecha || infoDia || 'No se agenda en fechas pasadas, domingos, festivos ni días cerrados.'}
        </div>
      </Field>

      <div style={{ marginTop: 16 }}>
        <div className="agenda-label" id={`${idBase}-modo-label`}>¿A QUÉ HORA VIENE?</div>
        <Segmented
          ariaLabel="¿A qué hora viene?"
          valor={form.modo}
          onChange={cambiarModo}
          opciones={[{ id: 'hora', label: 'Hora exacta' }, { id: 'franja', label: 'Franja' }]}
        />
        {form.modo === 'hora' ? (
          <>
            <div className="agenda-hora-fila">
              <select aria-label="Hora" value={hh || ''} onChange={(e) => setHora(e.target.value, mm)} className="agenda-input-mono">
                {horas.map((h) => (
                  <option key={h} value={pad(h)}>{`${pad(h)} · ${h < 12 ? 'a. m.' : 'p. m.'}`}</option>
                ))}
              </select>
              <span aria-hidden="true" className="agenda-hora-sep">:</span>
              <select aria-label="Minutos" value={mm || '00'} onChange={(e) => setHora(hh, e.target.value)} className="agenda-input-mono">
                {MINUTOS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className="agenda-ayuda">Formato 24 horas · {form.hora ? horaLegible(form.hora) : ''}</div>
          </>
        ) : (
          <>
            <div className="agenda-franjas" role="group" aria-label="Franja">
              {FRANJAS_CITA.filter((f) => franjas.includes(f.id)).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={form.franja === f.id}
                  className={`agenda-chip${form.franja === f.id ? ' is-activo' : ''}`}
                  onClick={() => set('franja', f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="agenda-ayuda">Úsala cuando el cliente no sabe la hora exacta.</div>
          </>
        )}
      </div>

      <Field label="RESPONSABLE (OPCIONAL)" htmlFor={`${idBase}-resp`} style={{ marginTop: 16 }}>
        <select id={`${idBase}-resp`} value={form.idTecnico} onChange={(e) => set('idTecnico', e.target.value)}>
          <option value="">Sin asignar</option>
          {tecnicos.map((t) => (
            <option key={t.id} value={t.id}>{t.nombre}</option>
          ))}
        </select>
        <div className="agenda-ayuda">
          {tecnicos.length === 0 ? 'No hay técnicos activos con la especialidad de este tipo de cita.' : `Técnicos activos · ${TIPOS_CITA[tipo].especialidad === 'VALORADOR_DANOS' ? 'valorador de daños' : 'asesor de servicio'}.`}
        </div>
      </Field>

      <Field label="NOTA (OPCIONAL)" htmlFor={`${idBase}-nota`} style={{ marginTop: 16 }}>
        <textarea
          id={`${idBase}-nota`}
          rows={2}
          maxLength={NOTA_CITA_MAX}
          placeholder="Ej.: viene con el perito de la aseguradora"
          value={form.nota}
          onChange={(e) => set('nota', e.target.value)}
        />
        <div className="agenda-contador">{form.nota.length}/{NOTA_CITA_MAX}</div>
      </Field>
    </>
  );
}
