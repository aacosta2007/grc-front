import { describe, expect, it } from 'vitest';
import { modulosParaNav } from './permissions';

const modulo = (modulos, id) => modulos.find((m) => m.id === id);

describe('modulosParaNav', () => {
  it('ADMIN sin taller: "Usuarios" apunta a /usuarios', () => {
    const modulos = modulosParaNav('ADMIN');
    expect(modulo(modulos, 'usuarios')).toMatchObject({ path: '/usuarios', label: 'Usuarios' });
    expect(modulo(modulos, 'usuarios-taller')).toBeUndefined();
  });

  it('ADMIN en modo taller: reemplaza Usuarios por "Usuarios del taller" del taller activo', () => {
    const modulos = modulosParaNav('ADMIN', { id: 7, nombre: 'Taller Siete' });
    expect(modulo(modulos, 'usuarios')).toBeUndefined();
    expect(modulo(modulos, 'usuarios-taller')).toMatchObject({
      path: '/talleres/7/usuarios',
      label: 'Usuarios del taller',
    });
  });

  it('SUPER_ADMIN en consola global: solo ve Talleres', () => {
    const modulos = modulosParaNav('SUPER_ADMIN');
    expect(modulos.map((m) => m.id)).toEqual(['talleres']);
  });

  it('ASESOR: sin Usuarios ni Usuarios del taller', () => {
    const modulos = modulosParaNav('ASESOR', { id: 7, nombre: 'Taller Siete' });
    expect(modulo(modulos, 'usuarios')).toBeUndefined();
    expect(modulo(modulos, 'usuarios-taller')).toBeUndefined();
  });
});
