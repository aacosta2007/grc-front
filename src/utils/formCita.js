import { aFecha, evaluarAgendable } from './agenda';

// { fecha, modo: 'hora'|'franja', hora, franja: 'MANANA'|'TARDE'|'DIA', idTecnico, nota }
export const formVacio = (extra = {}) => ({ fecha: '', modo: 'franja', hora: '', franja: 'MANANA', idTecnico: '', nota: '', ...extra });

export const formDeCita = (cita) => ({
  fecha: cita.fecha,
  modo: cita.hora ? 'hora' : 'franja',
  hora: cita.hora || '',
  franja: cita.franja || 'DIA',
  idTecnico: cita.idTecnico ? String(cita.idTecnico) : '',
  nota: cita.nota || '',
});

// { ok, mensaje } según las reglas del calendario (más "elige la hora" si falta)
export function validarForm(form, calendario) {
  if (form.modo === 'hora' && !form.hora && form.fecha) return { ok: false, mensaje: 'Elige la hora' };
  return evaluarAgendable(
    { fecha: form.fecha, hora: form.modo === 'hora' ? form.hora : null, franja: form.modo === 'hora' ? null : form.franja },
    calendario
  );
}

// Cuerpo para el servicio
export const cuerpoDeForm = (form) => ({
  fecha: form.fecha,
  hora: form.modo === 'hora' ? form.hora : null,
  franja: form.modo === 'hora' ? null : form.franja,
  nota: form.nota,
  idTecnico: form.idTecnico ? Number(form.idTecnico) : null,
});


const DIAS_CAMPO = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

// "mié 09/12/2026"
export const fechaCampo = (iso) => {
  const d = aFecha(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${DIAS_CAMPO[d.getDay()]} ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
};

