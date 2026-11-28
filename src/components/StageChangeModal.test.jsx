import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import StageChangeModal from './StageChangeModal';
import * as ordenService from '../services/ordenService';
import * as tecnicoService from '../services/tecnicoService';
import { getEtapa, MSG_FOTOS_SIN_NOTA } from '../utils/constants';

vi.mock('../services/ordenService', () => ({ cambiarEtapa: vi.fn() }));
vi.mock('../services/tecnicoService', () => ({ getTecnicosPorEspecialidad: vi.fn() }));

const ORDEN = { id: 2481, placa: 'ABC123', etapaActual: 'Latonería', columna: 'Latonería', etapasVisitadas: [1, 2] };
const TECNICOS = [
  { id: 7, nombre: 'Wilmer Cárdenas Ruiz', especialidad: 'PINTOR', enCurso: 2 },
  { id: 8, nombre: 'Luis Pérez', especialidad: 'PINTOR', enCurso: 0 },
];

const simularPantalla = (movil) => {
  window.matchMedia = vi.fn((query) => ({
    matches: movil,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
};

const montar = (etapaId = 6, props = {}) =>
  render(
    <StageChangeModal orden={ORDEN} etapaDestino={getEtapa(etapaId)} onClose={vi.fn()} onSaved={vi.fn()} {...props} />
  );

const guardarBtn = () => screen.getByRole('button', { name: /GUARDAR CAMBIO|GUARDANDO/ });

describe('StageChangeModal (móvil)', () => {
  beforeEach(() => {
    simularPantalla(true);
    tecnicoService.getTecnicosPorEspecialidad.mockResolvedValue(TECNICOS);
    ordenService.cambiarEtapa.mockReset();
    URL.createObjectURL = vi.fn(() => 'blob:foto');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    delete window.matchMedia;
  });

  it('exige técnico: lista de radios con "n en curso" filtrada por especialidad', async () => {
    montar(6);
    expect(tecnicoService.getTecnicosPorEspecialidad).toHaveBeenCalledWith('PINTOR');
    const radio = await screen.findByRole('radio', { name: /Wilmer Cárdenas Ruiz/ });
    expect(screen.getByText('2 EN CURSO · PINTOR')).toBeInTheDocument();
    expect(guardarBtn()).toBeDisabled();
    fireEvent.click(radio);
    expect(radio).toBeChecked();
    expect(guardarBtn()).toBeEnabled();
  });

  it('guarda con los mismos datos y muestra GUARDANDO… mientras tanto', async () => {
    let resolver;
    ordenService.cambiarEtapa.mockReturnValue(new Promise((r) => (resolver = r)));
    const onSaved = vi.fn();
    montar(6, { onSaved });
    fireEvent.click(await screen.findByRole('radio', { name: /Luis Pérez/ }));
    fireEvent.change(screen.getByLabelText(/Nota/), { target: { value: '  Pasa a cabina  ' } });
    fireEvent.click(guardarBtn());

    expect(ordenService.cambiarEtapa).toHaveBeenCalledWith({
      idOrden: 2481,
      idEtapa: 6,
      idTecnico: 8,
      nota: 'Pasa a cabina',
      notificar: true,
      archivos: [],
    });
    expect(guardarBtn()).toHaveTextContent('GUARDANDO…');
    expect(guardarBtn()).toBeDisabled();

    await act(async () => resolver({ placa: 'ABC123' }));
    expect(onSaved).toHaveBeenCalledWith({ placa: 'ABC123' });
  });

  it('fotos sin nota bloquean el guardado hasta escribir la nota', async () => {
    montar(3); // Bancada: no pide técnico
    expect(screen.getByText('Bancada no requiere técnico.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'TOMAR FOTO' })).toBeInTheDocument();
    expect(screen.getByTestId('adjfotos-camara')).toHaveAttribute('capture', 'environment');
    expect(guardarBtn()).toBeEnabled();

    const foto = new File(['x'], 'golpe.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByTestId('adjfotos-galeria'), { target: { files: [foto] } });
    expect(await screen.findByAltText('golpe.jpg')).toBeInTheDocument();
    expect(screen.getByText(MSG_FOTOS_SIN_NOTA)).toBeInTheDocument();
    expect(guardarBtn()).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Nota/), { target: { value: 'Golpe en el bómper' } });
    expect(guardarBtn()).toBeEnabled();
  });

  it('el switch de WhatsApp cambia "notificar"', async () => {
    ordenService.cambiarEtapa.mockResolvedValue({ placa: 'ABC123' });
    montar(3);
    const sw = screen.getByRole('switch', { name: 'Notificar al cliente por WhatsApp' });
    expect(sw).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(sw);
    expect(sw).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(guardarBtn());
    await waitFor(() => expect(ordenService.cambiarEtapa).toHaveBeenCalled());
    expect(ordenService.cambiarEtapa.mock.calls[0][0]).toMatchObject({ notificar: false, idTecnico: null });
  });

  it('si falla la carga de técnicos muestra el error y permite reintentar', async () => {
    tecnicoService.getTecnicosPorEspecialidad.mockRejectedValueOnce(new Error('Network Error'));
    montar(6);
    expect(await screen.findByText('Network Error')).toBeInTheDocument();
    expect(guardarBtn()).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'REINTENTAR' }));
    expect(await screen.findByRole('radio', { name: /Wilmer/ })).toBeInTheDocument();
    expect(tecnicoService.getTecnicosPorEspecialidad).toHaveBeenCalledTimes(2);
  });
});

describe('StageChangeModal (escritorio)', () => {
  beforeEach(() => {
    simularPantalla(false);
    tecnicoService.getTecnicosPorEspecialidad.mockResolvedValue(TECNICOS);
  });

  afterEach(() => {
    delete window.matchMedia;
  });

  it('mantiene el select de técnico y el checkbox', async () => {
    montar(6);
    const select = screen.getByLabelText(/Técnico responsable/);
    expect(select.tagName).toBe('SELECT');
    await screen.findByRole('option', { name: /Wilmer Cárdenas Ruiz · 2 en curso/ });
    expect(screen.getByRole('checkbox', { name: 'Notificar al cliente por WhatsApp' })).toBeChecked();
    expect(screen.getByText(/ADJUNTAR FOTOS/)).toBeInTheDocument();
  });
});
