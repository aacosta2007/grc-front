import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./httpClient', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  USE_MOCK: false,
}));

import http from './httpClient';
import * as ordenService from './ordenService';

// OrdenReparacionResponseDto tal como lo devuelve el backend
const ordenDto = (extra = {}) => ({
  idOrdenReparacion: 17,
  vehiculo: { idVehiculo: 3, placa: 'XXX123', marca: 'Toyota', modelo: 'Supra', anio: 1986, color: 'Rojo', vin: null },
  cliente: { idPersona: 4, nombreCompleto: 'Adrian Acosta', documento: '123', celular: '300', correo: null },
  usuarioCreador: 'Adrian Acosta',
  asesor: null,
  idEtapaActual: null,
  nombreEtapaActual: null,
  idTecnicoActual: null,
  nombreTecnicoActual: null,
  fechaInicioEtapa: null,
  diasEnEtapa: 0,
  diasEnTaller: 0,
  etapasVisitadas: [],
  alertas: { critico: false, vencido: false, proximo: false, proceso: true, diasParaEntrega: 15 },
  alerta: 'NORMAL',
  estado: 'ACTIVA',
  ubicacionActual: 'EN_TALLER',
  fechaIngresoCotizar: '2026-10-31',
  fechaIngresoReparacion: '2026-10-31',
  fechaDeEntregaEstimada: '2026-11-15',
  fechaDeEntregaReal: null,
  diasEstimadoEntrega: 15,
  createAt: '2026-10-31T09:00:00',
  updateAt: '2026-10-31T09:00:00',
  ...extra,
});

// OrdenEtapaFechaResponseDto (por fechaInicio)
const hist = (idEtapa, fechaInicio, { fechaFin = null, tecnico = null } = {}) => ({
  idOrdenEtapaFecha: idEtapa,
  idOrdenReparacion: 17,
  idEtapa,
  nombreEtapa: `Etapa ${idEtapa}`,
  idTecnico: tecnico ? tecnico.id : null,
  nombreTecnico: tecnico ? tecnico.nombre : null,
  fechaInicio,
  fechaFin,
  completada: fechaFin !== null,
});

const PEDRO = { id: 14, nombre: 'Pedro Pablo Arango' };

// Parte "datos" (JSON) y nombres de la parte "archivos" de un PATCH multipart
const llamadaMultipart = async (n = 0) => {
  const [url, form] = http.patch.mock.calls[n];
  expect(form).toBeInstanceOf(FormData);
  return {
    url,
    datos: JSON.parse(await form.get('datos').text()),
    archivos: form.getAll('archivos').map((f) => f.name),
  };
};
const foto = (nombre) => new File(['x'], nombre, { type: 'image/jpeg' });

// Responde GET según la ruta: { '/orden/17': dto, '/orden/17/etapas': [...] }
const rutasGet = (rutas) =>
  http.get.mockImplementation((url) =>
    url in rutas ? Promise.resolve(rutas[url]) : Promise.reject(new Error(`GET inesperado: ${url}`))
  );

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 9, 31, 12, 0, 0)); // 31 oct 2026, mediodía local
});

afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe('getHistorialEtapas', () => {
  it('usa la ruta /orden/{id}/etapas y adapta técnico y fechas', async () => {
    rutasGet({
      '/orden/17/etapas': [
        hist(1, '2026-10-31T08:00:00', { fechaFin: '2026-10-31T09:00:00', tecnico: PEDRO }),
        hist(3, '2026-10-31T09:00:00'), // Bancada: sin técnico, en curso
      ],
    });

    const h = await ordenService.getHistorialEtapas(17);

    expect(http.get).toHaveBeenCalledWith('/orden/17/etapas');
    expect(h[0]).toEqual({
      id: 1,
      idOrden: 17,
      idEtapa: 1,
      etapa: 'Etapa 1',
      tecnico: { id: 14, nombre: 'Pedro Pablo Arango' },
      usuario: null,
      fechaInicio: '2026-10-31T08:00:00',
      fechaFin: '2026-10-31T09:00:00',
    });
    expect(h[1]).toMatchObject({ idEtapa: 3, tecnico: null, fechaFin: null });
  });

  it('devuelve [] si la orden nunca entró a una etapa', async () => {
    rutasGet({ '/orden/17/etapas': [] });
    expect(await ordenService.getHistorialEtapas(17)).toEqual([]);
  });
});

describe('getOrden', () => {
  it('adapta el DTO con los campos calculados en una sola petición', async () => {
    rutasGet({
      '/orden/17': ordenDto({
        idEtapaActual: 2,
        nombreEtapaActual: 'Latonería',
        idTecnicoActual: 16,
        nombreTecnicoActual: 'Luis Latonero',
        fechaInicioEtapa: '2026-10-28T08:00:00',
        diasEnEtapa: 3,
        diasEnTaller: 5,
        etapasVisitadas: [1, 2],
        alertas: { critico: false, vencido: false, proximo: true, proceso: true, diasParaEntrega: 2 },
        alerta: 'PROXIMO',
      }),
    });

    const o = await ordenService.getOrden(17);

    expect(http.get).toHaveBeenCalledTimes(1);
    expect(o).toMatchObject({
      id: 17,
      placa: 'XXX123',
      cliente: { id: 4, nombre: 'Adrian Acosta' },
      idEtapaActual: 2,
      columna: 'Latonería',
      tecnicoActual: { id: 16, nombre: 'Luis Latonero' },
      fechaInicioEtapa: '2026-10-28T08:00:00',
      diasEnEtapa: 3,
      diasEnTaller: 5,
      etapasVisitadas: [1, 2],
      alertas: { proximo: true, diasParaEntrega: 2 },
      alerta: 'proximo',
      fechaEntregaEstimada: '2026-11-15',
      diasEstimadoEntrega: 15,
    });
  });

  it('una orden cerrada sin entrega no va al tablero y conserva sus etapas visitadas', async () => {
    rutasGet({
      '/orden/17': ordenDto({ estado: 'CERRADA', fechaDeEntregaReal: null, idEtapaActual: 9, etapasVisitadas: [1, 9], alerta: 'NORMAL' }),
    });

    const o = await ordenService.getOrden(17);

    expect(o).toMatchObject({ estado: 'CERRADA', entregada: false, columna: null, etapasVisitadas: [1, 9], alerta: 'normal' });
  });

  it('una orden entregada es CERRADA con fecha de entrega y va a la columna Entregado', async () => {
    rutasGet({
      '/orden/17': ordenDto({ estado: 'CERRADA', fechaDeEntregaReal: '2026-10-30', idEtapaActual: 9, etapasVisitadas: [1, 9] }),
    });

    const o = await ordenService.getOrden(17);

    expect(o).toMatchObject({ estado: 'CERRADA', entregada: true, columna: 'Entregado' });
  });

  it('mapea tipo, garantías, valoración y motivo de estado', async () => {
    rutasGet({
      '/orden/17': ordenDto({ tipo: 'GARANTIA', idOrdenOrigen: 9, garantias: [30], valorada: true, cargadaCesvi: false, motivoEstado: 'x', fechaEstado: '2026-10-30' }),
    });

    const o = await ordenService.getOrden(17);

    expect(o).toMatchObject({ tipo: 'GARANTIA', idOrdenOrigen: 9, garantias: [30], valorada: true, cargadaCesvi: false, motivoEstado: 'x' });
  });
});

describe('acciones de la ficha (devuelven la orden completa)', () => {
  beforeEach(() => {
    // La respuesta del PATCH ya trae los campos calculados
    http.patch.mockResolvedValue(ordenDto({ idEtapaActual: 6, etapasVisitadas: [1, 6] }));
  });

  it('cambiarEtapa manda CambioEtapaRequestDto y las fotos en multipart', async () => {
    const o = await ordenService.cambiarEtapa({
      idOrden: 17,
      idEtapa: 6,
      idTecnico: 20,
      nota: 'Listo',
      notificar: true,
      archivos: [foto('a.jpg'), foto('b.jpg')],
    });

    expect(await llamadaMultipart()).toEqual({
      url: '/orden/17/etapa',
      datos: { idEtapaDestino: 6, idTecnico: 20, nota: 'Listo', visibleCliente: true },
      archivos: ['a.jpg', 'b.jpg'],
    });
    expect(o.etapasVisitadas).toEqual([1, 6]);
    expect(http.get).not.toHaveBeenCalled(); // ya no recarga la orden
  });

  it('marcarIngresoCotizar sin nota manda la fecha local de hoy y nota null', async () => {
    const o = await ordenService.marcarIngresoCotizar(17);

    expect(await llamadaMultipart()).toEqual({
      url: '/orden/17/ingreso-cotizar',
      datos: { fecha: '2026-10-31', nota: null, visibleCliente: false },
      archivos: [],
    });
    expect(o.etapasVisitadas).toEqual([1, 6]);
  });

  it('marcarIngresoCotizar con nota, notificar y fotos los manda en la misma petición', async () => {
    await ordenService.marcarIngresoCotizar(17, { nota: '  Llega con golpe  ', notificar: true, archivos: [foto('c.jpg')] });

    expect(http.patch).toHaveBeenCalledTimes(1);
    expect(await llamadaMultipart()).toEqual({
      url: '/orden/17/ingreso-cotizar',
      datos: { fecha: '2026-10-31', nota: 'Llega con golpe', visibleCliente: true },
      archivos: ['c.jpg'],
    });
  });

  it('marcarIngresoReparacion usa la fecha local aunque en UTC ya sea mañana', async () => {
    vi.setSystemTime(new Date(2026, 9, 31, 23, 30, 0)); // 11:30 p. m. local

    await ordenService.marcarIngresoReparacion(17, { nota: 'Ingresa', archivos: [foto('d.jpg')] });

    expect(await llamadaMultipart()).toEqual({
      url: '/orden/17/ingreso-reparacion',
      datos: { fecha: '2026-10-31', nota: 'Ingresa', visibleCliente: false },
      archivos: ['d.jpg'],
    });
  });

  it('marcarDiasEstimados manda { dias } y conserva etapasVisitadas', async () => {
    const o = await ordenService.marcarDiasEstimados(17, 15);

    expect(http.patch).toHaveBeenCalledWith('/orden/17/dias-estimados', { dias: 15 });
    expect(o.id).toBe(17);
    expect(o.etapasVisitadas).toEqual([1, 6]);
  });

  it('entregarOrden manda EntregaRequestDto y las fotos en multipart', async () => {
    http.patch.mockResolvedValue(
      ordenDto({
        idEtapaActual: 9,
        estado: 'CERRADA',
        fechaDeEntregaReal: '2026-10-31',
        ubicacionActual: 'FUERA_DE_TALLER',
        etapasVisitadas: [1, 9],
      })
    );

    const o = await ordenService.entregarOrden({
      idOrden: 17,
      nota: 'Entregado sin novedad',
      notificar: false,
      archivos: [foto('e.jpg')],
    });

    expect(await llamadaMultipart()).toEqual({
      url: '/orden/17/entregar-orden',
      datos: { nota: 'Entregado sin novedad', visibleCliente: false },
      archivos: ['e.jpg'],
    });
    expect(o).toMatchObject({ estado: 'CERRADA', entregada: true, fechaEntregaReal: '2026-10-31', ubicacionActual: 'FUERA_DE_TALLER' });
    expect(o.etapasVisitadas).toEqual([1, 9]);
  });

  it('si el PATCH falla, propaga el error y no recarga la orden', async () => {
    http.patch.mockRejectedValue(Object.assign(new Error('La orden 17 ya pasó por la etapa Desarme'), { status: 409 }));

    await expect(ordenService.cambiarEtapa({ idOrden: 17, idEtapa: 1, idTecnico: 14 })).rejects.toThrow('ya pasó por la etapa');
    expect(http.get).not.toHaveBeenCalled();
  });
});

describe('getOrdenesKanban', () => {
  it('hace una sola petición y deja solo las órdenes con ingreso al taller', async () => {
    rutasGet({
      '/orden/entregadas': [],
      '/orden': [
        ordenDto({ idOrdenReparacion: 1, fechaIngresoReparacion: null, fechaDeEntregaEstimada: null, diasEnEtapa: null }), // solo cotización
        ordenDto({ idOrdenReparacion: 2, fechaIngresoReparacion: '2026-10-29', fechaDeEntregaEstimada: null, diasEnEtapa: 2 }), // Asignado
        ordenDto({
          idOrdenReparacion: 17,
          idEtapaActual: 2,
          nombreEtapaActual: 'Latonería',
          idTecnicoActual: 16,
          nombreTecnicoActual: 'Luis Latonero',
          etapasVisitadas: [1, 2],
          diasEnEtapa: 0,
        }),
      ],
    });

    const tablero = await ordenService.getOrdenesKanban();

    expect(http.get).toHaveBeenCalledTimes(2);
    expect(http.get).toHaveBeenCalledWith('/orden');
    expect(http.get).toHaveBeenCalledWith('/orden/entregadas', { params: { dias: 7 } });
    expect(tablero.map((o) => o.id)).toEqual([2, 17]);

    const asignada = tablero.find((o) => o.id === 2);
    expect(asignada).toMatchObject({ columna: 'Asignado', etapasVisitadas: [], diasEnEtapa: 2, tecnicoActual: null });

    const enLatoneria = tablero.find((o) => o.id === 17);
    expect(enLatoneria).toMatchObject({
      columna: 'Latonería',
      etapasVisitadas: [1, 2],
      diasEnEtapa: 0,
      alerta: 'normal',
      tecnicoActual: { id: 16, nombre: 'Luis Latonero' },
    });
  });

  it('usa la alerta que calcula el backend (en minúsculas)', async () => {
    rutasGet({
      '/orden/entregadas': [],
      '/orden': [
        ordenDto({ idOrdenReparacion: 1, idEtapaActual: 2, alerta: 'VENCIDO' }),
        ordenDto({ idOrdenReparacion: 2, idEtapaActual: 1, alerta: 'CRITICO' }),
        ordenDto({ idOrdenReparacion: 3, idEtapaActual: 5, alerta: 'PROXIMO' }),
      ],
    });

    const tablero = await ordenService.getOrdenesKanban();

    expect(tablero.map((o) => o.alerta)).toEqual(['vencido', 'critico', 'proximo']);
  });
});

describe('módulo Órdenes', () => {
  it('getListaOrdenes manda grupo, filtros y q (solo con 2 o más caracteres)', async () => {
    http.get.mockResolvedValue([ordenDto()]);

    await ordenService.getListaOrdenes({ grupo: 'taller', valoracion: 'valoradas', q: 'ab' });
    expect(http.get).toHaveBeenCalledWith('/orden/lista', { params: expect.objectContaining({ grupo: 'taller', valoracion: 'valoradas', q: 'ab' }) });

    http.get.mockClear();
    await ordenService.getListaOrdenes({ grupo: 'cerradas', cierre: 'entregadas', q: 'a' });
    expect(http.get).toHaveBeenCalledWith('/orden/lista', { params: expect.objectContaining({ grupo: 'cerradas', cierre: 'entregadas', q: undefined }) });
  });

  it('cancelarOrden manda el motivo en el cuerpo del DELETE', async () => {
    http.delete.mockResolvedValue(ordenDto({ estado: 'CANCELADA' }));
    await ordenService.cancelarOrden(17, 'No autorizó');
    expect(http.delete).toHaveBeenCalledWith('/orden/17', { data: { motivo: 'No autorizó' } });
  });

  it('cerrarSinEntregar y abrirGarantia mandan el motivo', async () => {
    http.patch.mockResolvedValue(ordenDto({ estado: 'CERRADA' }));
    await ordenService.cerrarSinEntregar(17, 'Pérdida total');
    expect(http.patch).toHaveBeenCalledWith('/orden/17/cerrar', { motivo: 'Pérdida total' });

    http.post.mockResolvedValue(ordenDto({ idOrdenReparacion: 30, tipo: 'GARANTIA', idOrdenOrigen: 17 }));
    const g = await ordenService.abrirGarantia(17, 'Pintura');
    expect(http.post).toHaveBeenCalledWith('/orden/17/garantia', { motivo: 'Pintura' });
    expect(g).toMatchObject({ id: 30, tipo: 'GARANTIA', idOrdenOrigen: 17 });
  });
});

describe('buscarOrdenesActivas (agendar cita)', () => {
  it('busca en el servidor con GET /orden/buscar?q= y adapta cada orden', async () => {
    http.get.mockResolvedValue([ordenDto()]);

    const lista = await ordenService.buscarOrdenesActivas('  KLM 482 ');

    expect(http.get).toHaveBeenCalledTimes(1);
    expect(http.get).toHaveBeenCalledWith('/orden/buscar', { params: { q: 'KLM 482' } });
    expect(lista).toHaveLength(1);
    expect(lista[0].id).toBe(ordenDto().idOrdenReparacion);
  });

  it('con menos de 2 caracteres no llama al servidor', async () => {
    expect(await ordenService.buscarOrdenesActivas('k')).toEqual([]);
    expect(http.get).not.toHaveBeenCalled();
  });
});
