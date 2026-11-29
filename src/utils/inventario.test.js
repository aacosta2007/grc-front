import { describe, expect, it } from 'vitest';
import {
  alternarDano,
  armarDatosInventario,
  esCedulaValidaInventario,
  estadoInicial,
  fmtKm,
  kilometrajeValido,
  piezasCarroceria,
  progresoInventario,
  textoTipos,
  vistaPestana,
} from './inventario';

// Catálogo pequeño con la forma del GET /inventario/items
const catalogo = [
  { categoria: 'TESTIGO', items: [{ idItemInventario: 1, codigo: 'CHECK_ENGINE', nombre: 'Check Engine' }, { idItemInventario: 2, codigo: 'ABS', nombre: 'ABS' }] },
  { categoria: 'VIDRIO', items: [{ idItemInventario: 3, codigo: 'PARABRISAS', nombre: 'Parabrisas' }] },
  { categoria: 'ACCESORIO', items: [{ idItemInventario: 4, codigo: 'GATO', nombre: 'Gato' }, { idItemInventario: 5, codigo: 'RADIO', nombre: 'Radio' }] },
  {
    categoria: 'CARROCERIA',
    items: [
      { idItemInventario: 6, codigo: 'TECHO', nombre: 'Techo' },
      { idItemInventario: 7, codigo: 'ESPEJO_IZQ', nombre: 'Espejo izq.' },
      { idItemInventario: 8, codigo: 'PIEZA_NUEVA', nombre: 'Pieza nueva' },
    ],
  },
];
const orden = { cliente: { nombre: 'Diana Rojas', documento: '1032456789' } };

describe('kilometraje y formato', () => {
  it('acepta enteros de 0 a 9.999.999', () => {
    expect(kilometrajeValido('0')).toBe(0);
    expect(kilometrajeValido(' 85320 ')).toBe(85320);
    expect(kilometrajeValido('9999999')).toBe(9999999);
    expect(kilometrajeValido('10000000')).toBeNull();
    expect(kilometrajeValido('-1')).toBeNull();
    expect(kilometrajeValido('1.5')).toBeNull();
    expect(kilometrajeValido('')).toBeNull();
  });

  it('separa los miles con punto', () => {
    expect(fmtKm(40000)).toBe('40.000');
    expect(fmtKm(1234567)).toBe('1.234.567');
  });

  it('el documento del firmante es solo dígitos, máx. 10', () => {
    expect(esCedulaValidaInventario('1032456789')).toBe(true);
    expect(esCedulaValidaInventario('')).toBe(false);
    expect(esCedulaValidaInventario('12345678901')).toBe(false);
    expect(esCedulaValidaInventario('12a')).toBe(false);
  });
});

describe('carrocería', () => {
  it('separa zonas del diagrama y otras piezas (una pieza nueva va a "otras")', () => {
    const { zonas, otras } = piezasCarroceria(catalogo[3].items);
    expect(zonas.map((z) => [z.codigo, z.area])).toEqual([['TECHO', 'te']]);
    expect(otras.map((p) => p.codigo)).toEqual(['ESPEJO_IZQ', 'PIEZA_NUEVA']);
  });

  it('tocar una pieza agrega o quita el tipo, sin reemplazar los otros', () => {
    let danos = alternarDano({}, 6, 'GOLPE');
    danos = alternarDano(danos, 6, 'RAYON');
    expect(danos).toEqual({ 6: ['RAYON', 'GOLPE'] });
    danos = alternarDano(danos, 6, 'GOLPE');
    expect(danos).toEqual({ 6: ['RAYON'] });
    expect(alternarDano(danos, 6, 'RAYON')).toEqual({});
  });

  it('lista los tipos en el orden de la leyenda', () => {
    expect(textoTipos(['GOLPE', 'RAYON'])).toBe('Rayón, Golpe');
  });
});

describe('progreso y payload', () => {
  it('arranca sin nada listo y con el firmante prellenado', () => {
    const e = estadoInicial(orden);
    expect(e.nombreFirmaCliente).toBe('Diana Rojas');
    expect(e.documentoFirmaCliente).toBe('1032456789');
    const p = progresoInventario(catalogo, e, { taller: false, cliente: false });
    expect(p.listos).toBe(0);
    expect(p.completo).toBe(false);
  });

  it('se completa con km, combustible, carrocería, vidrios, accesorios y las dos firmas', () => {
    const e = { ...estadoInicial(orden), kilometraje: '85320', nivelCombustible: 'MEDIO', sinDanos: true, vidrios: { 3: false }, accesorios: { 4: true, 5: false } };
    expect(progresoInventario(catalogo, e, { taller: true, cliente: false }).completo).toBe(false);
    const p = progresoInventario(catalogo, e, { taller: true, cliente: true });
    expect(p.completo).toBe(true);
    expect(p.items.find((i) => i.id === 'accesorios').detalle).toBe('2/2');
    // Sin nombre del firmante no está completo
    expect(progresoInventario(catalogo, { ...e, nombreFirmaCliente: ' ' }, { taller: true, cliente: true }).completo).toBe(false);
  });

  it('arma la hoja completa y una entrada de daño por pieza + tipo', () => {
    const e = {
      ...estadoInicial(orden),
      kilometraje: '85320',
      nivelCombustible: 'MEDIO',
      testigos: { 1: true },
      vidrios: { 3: true },
      accesorios: { 4: true, 5: false },
      danos: { 6: ['GOLPE', 'RAYON'], 7: ['ROTO_FALTANTE'] },
      observaciones: '  Rayón antiguo  ',
    };
    expect(armarDatosInventario(catalogo, e)).toEqual({
      kilometraje: 85320,
      nivelCombustible: 'MEDIO',
      observaciones: 'Rayón antiguo',
      nombreFirmaCliente: 'Diana Rojas',
      documentoFirmaCliente: '1032456789',
      detalles: [
        { idItemInventario: 1, marcado: true },
        { idItemInventario: 2, marcado: false },
        { idItemInventario: 3, marcado: true },
        { idItemInventario: 4, marcado: true },
        { idItemInventario: 5, marcado: false },
      ],
      danos: [
        { idItemInventario: 6, tipoDano: 'RAYON' },
        { idItemInventario: 6, tipoDano: 'GOLPE' },
        { idItemInventario: 7, tipoDano: 'ROTO_FALTANTE' },
      ],
    });
  });

  it('"sin daños visibles" no se envía: danos va vacío', () => {
    const e = { ...estadoInicial(orden), sinDanos: true };
    expect(armarDatosInventario(catalogo, e).danos).toEqual([]);
  });
});

describe('vistaPestana', () => {
  const activa = { estado: 'ACTIVA', fechaIngresoReparacion: '2026-11-20', fechaEntregaReal: null };
  it('elige la vista según la orden y el acta', () => {
    expect(vistaPestana(activa, { idInventario: 1 })).toBe('lectura');
    expect(vistaPestana(activa, null)).toBe('formulario');
    expect(vistaPestana({ ...activa, fechaIngresoReparacion: null }, null)).toBe('sin-ingreso');
    expect(vistaPestana({ ...activa, estado: 'ENTREGADA', fechaEntregaReal: '2026-11-25' }, null)).toBe('cerrada-sin-acta');
  });
});
