import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import HojaInventario from './HojaInventario';

const acta = {
  fecha: '2026-11-29T13:35:10',
  kilometraje: 85320,
  nivelCombustible: 'MEDIO',
  observaciones: '',
  nombreFirmaCliente: 'Diana Rojas',
  documentoFirmaCliente: '2020193133',
  piezasConDano: 0,
  usuario: { id: 1, nombre: 'Adrian Acosta' },
  vehiculo: { placa: 'HDM217', marca: 'Kia', modelo: 'Picanto', anio: 2020, color: 'Azul' },
  cliente: { nombre: 'Diana Rojas', documento: '2020193133', celular: '3000000000' },
  detalles: [{ categoria: 'TESTIGO', items: [{ idItemInventario: 1, nombre: 'ABS', marcado: true }] }],
  danos: [],
  imagenes: [{ id: 9 }, { id: 10 }],
};

const archivos = {
  firmaTaller: 'blob:taller',
  firmaCliente: 'blob:cliente',
  fotos: [
    { id: 9, nombre: '', url: 'blob:f9' },
    { id: 10, nombre: '', url: 'blob:f10' },
  ],
  listo: true,
  error: '',
};

describe('HojaInventario', () => {
  it('es una sola hoja con las firmas y sin las fotos del acta', () => {
    const { container } = render(<HojaInventario numero={4} acta={acta} archivos={archivos} />);
    expect(container.querySelectorAll('article.hoja')).toHaveLength(1);
    expect(screen.getByRole('img', { name: 'Firma del taller' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Firma del cliente' })).toBeInTheDocument();
    const fuentes = [...container.querySelectorAll('img')].map((i) => i.getAttribute('src'));
    expect(fuentes).not.toContain('blob:f9');
    expect(fuentes).not.toContain('blob:f10');
  });
});
