import { describe, expect, it } from 'vitest';
import {
  agruparCitas, compararCitas, primerDiaHabil, describirDia, diasDeSemana, evaluarAgendable, franjasDisponibles, horasDisponibles, lunesDe,
  normalizarHora, rangoTexto, resumenSemana,
} from './agenda';
import { festivosColombia } from './festivos';

const horario = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'].map((dia) => ({
  dia, abierto: true, horaApertura: '07:00', horaCierre: dia === 'SABADO' ? '12:00' : '17:00',
}));
const cal = (extra = {}) => ({ horario, festivos: { '2026-12-08': 'Inmaculada Concepción' }, diasCerrados: [{ fecha: '2026-12-24', motivo: 'Cierre' }], ...extra });

describe('semana', () => {
  it('el lunes de cualquier día y los 7 días', () => {
    expect(lunesDe('2026-12-08')).toBe('2026-12-07');
    expect(lunesDe('2026-12-13')).toBe('2026-12-07');
    expect(lunesDe('2026-12-07')).toBe('2026-12-07');
    expect(diasDeSemana('2026-12-07')).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
  });
  it('rango legible', () => {
    expect(rangoTexto('2026-12-07')).toMatch(/7\s*[–-]\s*13 dic/i);
  });
  it('normaliza horas', () => {
    expect(normalizarHora('07:00:00')).toBe('07:00');
    expect(normalizarHora(null)).toBeNull();
  });
});

describe('orden de citas en el día', () => {
  const c = (id, hora, franja, extra = {}) => ({ idCita: id, hora, franja, estado: 'PROGRAMADA', ...extra });
  it('con hora primero (por hora), luego mañana, tarde y todo el día', () => {
    const lista = [c(1, null, null), c(2, null, 'TARDE'), c(3, '15:00', 'TARDE'), c(4, null, 'MANANA'), c(5, '08:30', 'MANANA')];
    expect(lista.sort(compararCitas).map((x) => x.idCita)).toEqual([5, 3, 4, 2, 1]);
  });
  it('agruparCitas no pierde citas', () => {
    const lista = [c(1, '08:00', 'MANANA'), c(2, null, 'TARDE')];
    expect(agruparCitas(lista).flatMap((g) => g.citas)).toHaveLength(2);
  });
  it('resumen cuenta vencidas', () => {
    const r = resumenSemana([c(1, '08:00', 'MANANA', { tipo: 'ENTREGA', vencida: true }), c(2, null, null, { tipo: 'ENTREGA' })]);
    expect(r.total).toBe(2);
    expect(r.vencidas).toBe(1);
  });
});

describe('festivos de Colombia', () => {
  it('2026 incluye la Inmaculada y el Viernes Santo', () => {
    const f = festivosColombia(2026);
    expect(f.find((x) => x.fecha === '2026-12-08').nombre).toMatch(/Inmaculada/);
    expect(f.find((x) => x.fecha === '2026-04-03')).toBeTruthy();
    expect(f.find((x) => x.fecha === '2026-01-01')).toBeTruthy();
  });
});

describe('¿se puede agendar?', () => {
  const hoyPasado = '2020-01-06';
  it('describe domingo, festivo, cerrado y hábil', () => {
    expect(describirDia('2026-12-13', cal()).habil).toBe(false);
    expect(describirDia('2026-12-08', cal()).habil).toBe(false);
    expect(describirDia('2026-12-24', cal()).habil).toBe(false);
    const ok = describirDia('2026-12-10', cal());
    expect(ok.habil).toBe(true);
    expect(ok.horaApertura).toBe('07:00');
  });
  it('rechaza pasado, domingo, festivo, cerrado', () => {
    expect(evaluarAgendable({ fecha: hoyPasado }, cal()).ok).toBe(false);
    expect(evaluarAgendable({ fecha: '2099-12-06' }, cal()).ok).toBe(false); // domingo
    expect(evaluarAgendable({ fecha: '2099-01-01' }, cal({ festivos: { '2099-01-01': 'Año nuevo' } })).ok).toBe(false);
    expect(evaluarAgendable({ fecha: '2099-12-24' }, cal({ diasCerrados: [{ fecha: '2099-12-24', motivo: 'x' }] })).ok).toBe(false);
    expect(evaluarAgendable({ fecha: '2099-12-23' }, cal()).ok).toBe(true);
  });
  it('la hora debe caer dentro del horario', () => {
    expect(evaluarAgendable({ fecha: '2099-12-23', hora: '06:00' }, cal()).ok).toBe(false);
    expect(evaluarAgendable({ fecha: '2099-12-23', hora: '17:30' }, cal()).ok).toBe(false);
    expect(evaluarAgendable({ fecha: '2099-12-23', hora: '10:15' }, cal()).ok).toBe(true);
  });
  it('sábado cierra a las 12: sin franja de tarde ni horas posteriores', () => {
    const sabado = '2099-12-19'; // sábado
    expect(franjasDisponibles(sabado, cal())).not.toContain('TARDE');
    expect(evaluarAgendable({ fecha: sabado, franja: 'TARDE' }, cal()).ok).toBe(false);
    expect(horasDisponibles(sabado, cal()).every((h) => h < 12)).toBe(true);
  });
  it('día que abre a las 12 no ofrece mañana', () => {
    const h = horario.map((d) => (d.dia === 'MARTES' ? { ...d, horaApertura: '12:00' } : d));
    expect(franjasDisponibles('2099-12-22', cal({ horario: h }))).not.toContain('MANANA');
  });
});

describe('primer día hábil', () => {
  it('salta domingo, festivo y día cerrado', () => {
    // 2099-12-19 es sábado: domingo 20 cerrado, lunes 21 festivo, martes 22 cerrado, miércoles 23 hábil
    const c = cal({ festivos: { '2099-12-21': 'F' }, diasCerrados: [{ fecha: '2099-12-22', motivo: 'x' }] });
    expect(primerDiaHabil('2099-12-20', c)).toBe('2099-12-23');
    expect(primerDiaHabil('2099-12-23', c)).toBe('2099-12-23');
  });
  it('sin horario cargado devuelve la fecha pedida', () => {
    expect(primerDiaHabil('2099-12-20', { horario: [], festivos: {}, diasCerrados: [] })).toBe('2099-12-20');
  });
});
