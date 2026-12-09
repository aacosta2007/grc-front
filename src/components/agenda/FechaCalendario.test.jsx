import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import FechaCalendario from './FechaCalendario';
import { fechaCampo } from '../../utils/formCita';
import { hoyISO, sumarDias } from '../../utils/agenda';

const horario = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'].map((dia) => ({ dia, abierto: true, horaApertura: '07:00', horaCierre: '17:00' }));

describe('FechaCalendario', () => {
  it('formatea la fecha como "mié 09/12/2026"', () => {
    expect(fechaCampo('2026-12-09')).toBe('mié 09/12/2026');
  });

  it('deshabilita pasadas, domingos y festivos, y elige un día hábil', () => {
    const onChange = vi.fn();
    const hoy = hoyISO();
    const festivo = sumarDias(hoy, 3);
    render(<FechaCalendario id="f" value="" onChange={onChange} calendario={{ horario, festivos: { [festivo]: 'Festivo X' }, diasCerrados: [] }} />);
    fireEvent.click(screen.getByRole('button', { name: /elige la fecha/i }));
    expect(document.querySelector(`[data-dia="${festivo}"]`)).toBeDisabled();
    expect(document.querySelector(`[data-dia="${festivo}"]`).title).toMatch(/Festivo/);
    expect(document.querySelector(`[data-dia="${sumarDias(hoy, -1)}"]`)).toBeDisabled();
    const libre = [...document.querySelectorAll('[data-dia]')].find((b) => !b.disabled && b.dataset.dia >= hoy);
    fireEvent.click(libre);
    expect(onChange).toHaveBeenCalledWith(libre.dataset.dia);
  });

  it('cierra con Escape', () => {
    render(<FechaCalendario id="f" value="" onChange={() => {}} calendario={{ horario, festivos: {}, diasCerrados: [] }} />);
    fireEvent.click(screen.getByRole('button', { name: /elige la fecha/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
