import { beforeEach, describe, expect, it, vi } from 'vitest';

const estado = vi.hoisted(() => ({ useMock: false }));

vi.mock('./httpClient', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  get USE_MOCK() {
    return estado.useMock;
  },
}));
vi.mock('./session', () => ({ getSessionUser: () => ({ id: 2 }) }));

import http from './httpClient';
import * as agendaService from './agendaService';

const cita = (extra = {}) => ({
  idCita: 5, idOrden: 10, tipo: 'ENTREGA', estado: 'PROGRAMADA', fecha: '2026-12-09', hora: '10:00:00', franja: null,
  nota: null, vencida: false, placa: 'ABC123', idTecnico: null, nombreTecnico: null, ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  estado.useMock = false;
});

describe('agendaService (backend real)', () => {
  it('getAgenda pide el rango y normaliza horas a HH:mm', async () => {
    http.get.mockResolvedValue({
      desde: '2026-12-07', hasta: '2026-12-13',
      dias: [{ fecha: '2026-12-09', habil: true, horaApertura: '07:00:00', horaCierre: '17:00:00', citas: [cita()] }],
    });
    const r = await agendaService.getAgenda({ desde: '2026-12-07', hasta: '2026-12-13' });
    expect(http.get).toHaveBeenCalledWith('/agenda', { params: expect.objectContaining({ desde: '2026-12-07', hasta: '2026-12-13' }) });
    expect(r.dias[0].horaApertura).toBe('07:00');
    expect(r.dias[0].citas[0].hora).toBe('10:00');
  });

  it('buscarCitas y getCitasOrden usan sus rutas', async () => {
    http.get.mockResolvedValue([cita()]);
    await agendaService.buscarCitas('abc');
    expect(http.get).toHaveBeenCalledWith('/agenda/buscar', { params: { q: 'abc' } });
    await agendaService.getCitasOrden(10);
    expect(http.get).toHaveBeenLastCalledWith('/orden/10/citas');
  });

  it('agendarCita manda hora o franja, nunca ambas, y limpia la nota', async () => {
    http.post.mockResolvedValue(cita());
    await agendaService.agendarCita({ idOrden: 10, tipo: 'ENTREGA', fecha: '2026-12-09', hora: '10:00', franja: 'TARDE', nota: '  hola ', idTecnico: 3 });
    expect(http.post).toHaveBeenCalledWith('/agenda', { idOrden: 10, tipo: 'ENTREGA', fecha: '2026-12-09', hora: '10:00', franja: null, nota: 'hola', idTecnico: 3 });
    await agendaService.agendarCita({ idOrden: 10, tipo: 'ENTREGA', fecha: '2026-12-09', franja: 'DIA', nota: '' });
    expect(http.post.mock.calls[1][1]).toMatchObject({ hora: null, franja: null, nota: null, idTecnico: null });
  });

  it('reprograma, asigna, cancela y marca no asistió', async () => {
    http.put.mockResolvedValue(cita());
    http.patch.mockResolvedValue(cita());
    await agendaService.reprogramarCita(5, { fecha: '2026-12-10', franja: 'MANANA' });
    expect(http.put).toHaveBeenCalledWith('/agenda/5/reprogramar', expect.objectContaining({ fecha: '2026-12-10', franja: 'MANANA', hora: null }));
    await agendaService.asignarResponsable(5, 9);
    expect(http.patch).toHaveBeenLastCalledWith('/agenda/5/responsable', { idTecnico: 9 });
    await agendaService.asignarResponsable(5, '');
    expect(http.patch).toHaveBeenLastCalledWith('/agenda/5/responsable', { idTecnico: null });
    await agendaService.cancelarCita(5, 'No viene');
    expect(http.patch).toHaveBeenLastCalledWith('/agenda/5/cancelar', { motivo: 'No viene' });
    await agendaService.marcarNoAsistio(5);
    expect(http.patch).toHaveBeenLastCalledWith('/agenda/5/no-asistio');
  });

  it('cumplirCita envía JSON sin fotos y multipart con fotos', async () => {
    http.patch.mockResolvedValue(cita({ estado: 'CUMPLIDA' }));
    await agendaService.cumplirCita(5, { fecha: '2026-12-08', nota: 'ok', visibleCliente: true });
    expect(http.patch).toHaveBeenLastCalledWith('/agenda/5/cumplir', { fecha: '2026-12-08', nota: 'ok', visibleCliente: true });
    const archivo = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
    await agendaService.cumplirCita(5, { nota: 'con foto', archivos: [archivo] });
    const cuerpo = http.patch.mock.calls[1][1];
    expect(cuerpo).toBeInstanceOf(FormData);
    expect(cuerpo.get('datos')).toBeTruthy();
    expect(cuerpo.getAll('archivos')).toHaveLength(1);
  });

  it('horario, días cerrados y festivos', async () => {
    http.get.mockResolvedValueOnce([{ dia: 'LUNES', abierto: true, horaApertura: '07:00:00', horaCierre: '17:00:00' }]);
    const h = await agendaService.getHorario();
    expect(h[0].horaApertura).toBe('07:00');
    http.put.mockResolvedValue([{ dia: 'LUNES', abierto: false, horaApertura: null, horaCierre: null }]);
    await agendaService.guardarHorario([{ dia: 'LUNES', abierto: false, horaApertura: '07:00', horaCierre: '17:00' }]);
    expect(http.put).toHaveBeenCalledWith('/agenda/horario', [{ dia: 'LUNES', abierto: false, horaApertura: null, horaCierre: null }]);
    http.post.mockResolvedValue({});
    await agendaService.crearDiaCerrado({ fecha: '2026-12-24', motivo: ' Cierre ' });
    expect(http.post).toHaveBeenCalledWith('/agenda/dias-cerrados', { fecha: '2026-12-24', motivo: 'Cierre' });
    await agendaService.eliminarDiaCerrado(3);
    expect(http.delete).toHaveBeenCalledWith('/agenda/dias-cerrados/3');
    await agendaService.getFestivos(2026);
    expect(http.get).toHaveBeenLastCalledWith('/agenda/festivos', { params: { anio: 2026 } });
  });
});

describe('agendaService (mock)', () => {
  it('agenda, rechaza duplicados y días cerrados con citas', async () => {
    estado.useMock = true;
    const { hoyISO, sumarDias, lunesDe } = await import('../utils/agenda');
    const hoy = hoyISO();
    const sem = await agendaService.getAgenda({ desde: lunesDe(hoy), hasta: sumarDias(lunesDe(hoy), 6) });
    expect(sem.dias).toHaveLength(7);
    const todas = sem.dias.flatMap((d) => d.citas);
    expect(todas.length).toBeGreaterThan(0);
    const prog = todas.find((c) => c.estado === 'PROGRAMADA' && c.fecha >= hoy);
    await expect(agendaService.cancelarCita(prog.idCita, '')).rejects.toThrow();
    const cancelada = await agendaService.cancelarCita(prog.idCita, 'Cliente lo pidió');
    expect(cancelada.estado).toBe('CANCELADA');
    await expect(agendaService.cancelarCita(prog.idCita, 'otra vez')).rejects.toMatchObject({ status: 409 });
  });
});
