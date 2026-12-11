import React, { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import PiezaAutocomplete from './PiezaAutocomplete';
import { PIEZAS_CATALOGO, sugerirPiezas } from '../../utils/piezasCatalogo';

// Envoltorio con estado, como lo usa la hoja de valoración
function Campo({ onEnter = () => {}, excluir, inicial = '' }) {
  const [valor, setValor] = useState(inicial);
  return (
    <>
      <label htmlFor="pieza">NOMBRE DE LA PIEZA</label>
      <PiezaAutocomplete id="pieza" value={valor} onChange={setValor} onEnter={() => onEnter(valor)} excluir={excluir} />
    </>
  );
}

const campo = () => screen.getByRole('combobox', { name: 'NOMBRE DE LA PIEZA' });
const opciones = () => screen.queryAllByRole('option').map((o) => o.textContent);

describe('sugerirPiezas', () => {
  it('coincide con el comienzo de cualquier palabra, sin mayúsculas ni tildes', () => {
    expect(sugerirPiezas('parag')).toEqual([
      'Paragolpes delantero',
      'Paragolpes trasero',
      'Soporte central paragolpes delantero',
      'Soportes paragolpes delantero',
      'Rejilla paragolpes delantero',
      'Soporte central paragolpes trasero',
      'Soportes paragolpes trasero',
    ]);
    expect(sugerirPiezas('CAMARA')).toEqual(['Cámara de reversa']);
    expect(sugerirPiezas('panoramico')).toEqual(['Panorámico delantero', 'Panorámico trasero']);
  });

  it('con varias palabras exige todas ("trasero" también encuentra)', () => {
    expect(sugerirPiezas('rin trasero')).toEqual(['Rin trasero izquierdo', 'Rin trasero derecho']);
    expect(sugerirPiezas('trasero', { max: 100 })).toContain('Amortiguador trasero derecho');
  });

  it('excluye las piezas indicadas y no sugiere nada sin texto', () => {
    expect(sugerirPiezas('farola', { excluir: ['farola IZQUIERDA'] })).toEqual(['Farola derecha']);
    expect(sugerirPiezas('   ')).toEqual([]);
  });

  it('el catálogo trae las posiciones completas y sin duplicados', () => {
    expect(PIEZAS_CATALOGO).toContain('Manija exterior trasera derecha');
    expect(PIEZAS_CATALOGO).toContain('Paral C izquierdo');
    expect(PIEZAS_CATALOGO).toContain('Llanta delantero izquierdo');
    expect(new Set(PIEZAS_CATALOGO).size).toBe(PIEZAS_CATALOGO.length);
  });
});

describe('PiezaAutocomplete', () => {
  it('muestra la lista al escribir y la marca como expandida', () => {
    render(<Campo />);
    expect(campo()).toHaveAttribute('aria-expanded', 'false');
    fireEvent.change(campo(), { target: { value: 'guardaf' } });
    expect(campo()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('listbox', { name: 'Piezas sugeridas' })).toBeInTheDocument();
    expect(opciones()).toEqual(['Guardafango delantero izquierdo', 'Guardafango delantero derecho']);
  });

  it('las flechas marcan una sugerencia y Enter la elige sin agregar', () => {
    const onEnter = vi.fn();
    render(<Campo onEnter={onEnter} />);
    fireEvent.change(campo(), { target: { value: 'guardaf' } });

    fireEvent.keyDown(campo(), { key: 'ArrowDown' });
    fireEvent.keyDown(campo(), { key: 'ArrowDown' });
    const marcada = screen.getByRole('option', { name: 'Guardafango delantero derecho' });
    expect(marcada).toHaveAttribute('aria-selected', 'true');
    expect(campo()).toHaveAttribute('aria-activedescendant', marcada.id);
    // Vuelve al principio después de la última
    fireEvent.keyDown(campo(), { key: 'ArrowDown' });
    expect(screen.getByRole('option', { name: 'Guardafango delantero izquierdo' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(campo(), { key: 'ArrowUp' });

    fireEvent.keyDown(campo(), { key: 'Enter' });
    expect(campo()).toHaveValue('Guardafango delantero derecho');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onEnter).not.toHaveBeenCalled();
  });

  it('Enter sin sugerencia marcada agrega el texto libre', () => {
    const onEnter = vi.fn();
    render(<Campo onEnter={onEnter} />);
    fireEvent.change(campo(), { target: { value: 'Travesaño frontal' } });
    fireEvent.keyDown(campo(), { key: 'Enter' });
    expect(onEnter).toHaveBeenCalledWith('Travesaño frontal');

    fireEvent.change(campo(), { target: { value: 'capo' } });
    expect(opciones()).toEqual(['Capó', 'Bisagras capó']);
    fireEvent.keyDown(campo(), { key: 'Enter' });
    expect(onEnter).toHaveBeenLastCalledWith('capo');
  });

  it('elige con el mouse y Esc cierra la lista sin borrar el texto', () => {
    render(<Campo />);
    fireEvent.change(campo(), { target: { value: 'stop' } });
    fireEvent.mouseDown(screen.getByRole('option', { name: 'Stop derecho' }));
    expect(campo()).toHaveValue('Stop derecho');

    fireEvent.change(campo(), { target: { value: 'stop' } });
    fireEvent.keyDown(campo(), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(campo()).toHaveValue('stop');
  });

  it('no ofrece las piezas excluidas', () => {
    render(<Campo excluir={['Stop izquierdo']} />);
    fireEvent.change(campo(), { target: { value: 'stop' } });
    expect(opciones()).toEqual(['Stop derecho']);
  });
});
