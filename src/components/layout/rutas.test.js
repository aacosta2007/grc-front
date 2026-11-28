import { describe, expect, it } from 'vitest';
import { rutaPadre, tipoPantalla, tituloPara } from './rutas';

describe('tipoPantalla', () => {
  it.each([
    ['/alertas', 'raiz'],
    ['/backlog', 'raiz'],
    ['/ficha', 'raiz'],
    ['/ficha/', 'raiz'],
    ['/valoracion', 'raiz'],
    ['/tecnicos', 'raiz'],
    ['/usuarios', 'raiz'],
    ['/alertas/avisos/critico', 'detalle'],
    ['/ficha/2481', 'detalle'],
    ['/valoracion/2481', 'tarea'],
    ['/nueva-orden', 'tarea'],
  ])('%s → %s', (ruta, tipo) => {
    expect(tipoPantalla(ruta)).toBe(tipo);
  });
});

describe('rutaPadre', () => {
  it('es null en las raíces', () => {
    expect(rutaPadre('/alertas')).toBeNull();
    expect(rutaPadre('/ficha')).toBeNull();
  });
  it('sube un nivel en detalles y tareas', () => {
    expect(rutaPadre('/alertas/avisos/vencido')).toBe('/alertas');
    expect(rutaPadre('/ficha/2481')).toBe('/ficha');
    expect(rutaPadre('/valoracion/2481')).toBe('/valoracion');
    expect(rutaPadre('/nueva-orden')).toBe('/alertas');
  });
});

describe('tituloPara', () => {
  it('mantiene los textos de escritorio', () => {
    expect(tituloPara('/backlog', 'ADMIN')).toEqual(['Backlog', 'TABLERO DE ETAPAS']);
    expect(tituloPara('/ficha/2481', 'ADMIN')).toEqual(['Buscar placa', 'FICHA DE LA ORDEN DE TRABAJO']);
    expect(tituloPara('/alertas/avisos/critico', 'ADMIN')).toEqual(['Órdenes críticas', 'LISTA DE AVISOS · ALERTAS DE ENTREGA']);
    expect(tituloPara('/alertas/avisos/xyz', 'ADMIN')[0]).toBe('Avisos');
    expect(tituloPara('/nueva-orden', 'ADMIN')).toEqual(['Nueva orden', 'REGISTRO DE CLIENTE, VEHÍCULO Y ORDEN']);
    expect(tituloPara('/valoracion/2481', 'ADMIN')).toEqual(['Valoración', 'HOJA DE PIEZAS · CESVI COLOMBIA']);
    expect(tituloPara('/tecnicos', 'ASESOR')).toEqual(['Técnicos', 'CATÁLOGO DE TÉCNICOS · SOLO LECTURA']);
    expect(tituloPara('/tecnicos', 'ADMIN')).toEqual(['Técnicos', 'CATÁLOGO DE TÉCNICOS DEL TALLER']);
    expect(tituloPara('/usuarios', 'ADMIN')).toEqual(['Usuarios', 'CUENTAS Y ROLES DEL SISTEMA']);
    expect(tituloPara('/otra', 'ADMIN')).toEqual(['Servimacromotor', 'GRC']);
    const [t, sub] = tituloPara('/alertas', 'ADMIN');
    expect(t).toBe('Alertas');
    expect(sub).toMatch(/^PANEL OPERATIVO · \d{2} [A-Z]{3} \d{4}$/);
  });

  it('usa los textos cortos del prototipo en móvil', () => {
    expect(tituloPara('/backlog', 'ADMIN', true)).toEqual(['Tablero', 'TABLERO DE ETAPAS']);
    expect(tituloPara('/ficha', 'ADMIN', true)).toEqual(['Buscar placa', 'FICHA DE LA ORDEN']);
    expect(tituloPara('/ficha/2481', 'ADMIN', true)).toEqual(['Ficha', 'N.º 2481 · FICHA']);
    expect(tituloPara('/valoracion/2481', 'ADMIN', true)).toEqual(['Hoja · N.º 2481', 'HOJA DE VALORACIÓN']);
    expect(tituloPara('/nueva-orden', 'ADMIN', true)).toEqual(['Nueva orden', 'CLIENTE, VEHÍCULO Y ORDEN']);
    expect(tituloPara('/alertas/avisos/critico', 'ADMIN', true)).toEqual(['Órdenes críticas', 'LISTA DE AVISOS']);
    expect(tituloPara('/alertas', 'ADMIN', true)[1]).toMatch(/^PANEL OPERATIVO · \d{2} [A-Z]{3}$/);
  });
});
