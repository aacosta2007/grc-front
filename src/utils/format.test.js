import { describe, expect, it } from 'vitest';
import { addDias, diffDias, fmtFecha, fmtFechaCorta } from './format';

describe('fechas LocalDate del backend ("YYYY-MM-DD")', () => {
  it('se muestran en el día correcto (no el anterior por UTC)', () => {
    expect(fmtFecha('2026-10-31')).toBe('31 OCT 2026');
    expect(fmtFecha('2026-01-01')).toBe('01 ENE 2026');
    expect(fmtFechaCorta('2026-11-15')).toBe('15 NOV');
  });

  it('cuentan días calendario completos', () => {
    expect(diffDias('2026-10-31', new Date(2026, 9, 31, 23, 59))).toBe(0);
    expect(diffDias('2026-10-29', new Date(2026, 9, 31, 8, 0))).toBe(2);
    expect(diffDias(new Date(2026, 9, 31), '2026-11-15')).toBe(15);
  });

  it('addDias parte de la medianoche local', () => {
    expect(fmtFecha(addDias('2026-10-31', 15))).toBe('15 NOV 2026');
  });
});

describe('otros formatos se siguen leyendo igual', () => {
  it('LocalDateTime sin zona y objetos Date', () => {
    expect(fmtFecha('2026-10-31T10:15:00')).toBe('31 OCT 2026');
    expect(fmtFecha(new Date(2026, 9, 31))).toBe('31 OCT 2026');
  });

  it('valores vacíos', () => {
    expect(fmtFecha(null)).toBe('—');
    expect(fmtFecha('')).toBe('—');
  });
});

describe('datos de personas', () => {
  it('celular: 10 dígitos, 57+10 y E.164 del backend', async () => {
    const { fmtCelular, fmtDocumento } = await import('./format');
    expect(fmtCelular('3001112233')).toBe('+57 300 111 2233');
    expect(fmtCelular('+573045649705')).toBe('+57 304 564 9705');
    expect(fmtCelular('300-111-2233')).toBe('+57 300 111 2233');
    expect(fmtCelular('')).toBe('');
    expect(fmtDocumento('1032456789')).toBe('1.032.456.789');
  });

  it('validaciones en vivo', async () => {
    const { errorNombre, errorCelular, errorCorreo } = await import('./format');
    expect(errorNombre('María Fernanda')).toBe('');
    expect(errorNombre('Ana 2')).toBe('Solo letras y espacios.');
    expect(errorCelular('300 111')).toMatch(/10 a 15 dígitos \(lleva 6\)/);
    expect(errorCelular('abc')).toBe('Solo números.');
    expect(errorCelular('+57 300 111 2233')).toBe('');
    expect(errorCorreo('a@b')).toBe('Correo con formato inválido.');
    expect(errorCorreo('')).toBe('');
  });
});
