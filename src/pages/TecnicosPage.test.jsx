import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import TecnicosPage from './TecnicosPage';
import { useAuth } from '../context/AuthContext';
import * as tecnicoService from '../services/tecnicoService';

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../services/tecnicoService', () => ({
  getTecnicos: vi.fn(),
  crearTecnico: vi.fn(),
  actualizarTecnico: vi.fn(),
  desactivarTecnico: vi.fn(),
  reactivarTecnico: vi.fn(),
}));

const TECNICOS = [
  { id: 1, nombre: 'Wilmer Cárdenas', documento: '1014778112', celular: '311 220 4471', especialidad: 'PINTOR', activo: true, enCurso: 2 },
  { id: 2, nombre: 'Jhon Pérez', documento: '80111222', celular: '300 111 2222', especialidad: 'LATONERO', activo: false, enCurso: 0 },
];

const matchMediaOriginal = window.matchMedia;
const simularPantalla = (movil) => {
  window.matchMedia = vi.fn((query) => ({
    matches: movil,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
};

beforeEach(() => {
  tecnicoService.getTecnicos.mockResolvedValue(TECNICOS);
  tecnicoService.actualizarTecnico.mockResolvedValue({});
});
afterEach(() => {
  window.matchMedia = matchMediaOriginal;
  vi.clearAllMocks();
});

const pintar = (rol = 'ADMIN') => {
  useAuth.mockReturnValue({ usuario: { id: 9, nombre: 'Admin', rol }, rol });
  return render(<TecnicosPage />);
};

describe('TecnicosPage · móvil', () => {
  beforeEach(() => simularPantalla(true));

  it('pinta tarjetas en vez de tabla, con estado en texto', async () => {
    pintar();
    const lista = await screen.findByRole('list', { name: 'Técnicos registrados' });
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    const items = within(lista).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText('ACTIVO')).toBeInTheDocument();
    expect(within(items[1]).getByText('INACTIVO')).toBeInTheDocument();
    expect(within(items[1]).getByRole('button', { name: 'Reactivar Jhon Pérez' })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Mostrar inactivos' })).toBeInTheDocument();
  });

  it('Editar abre la hoja con los datos y guarda', async () => {
    pintar();
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Wilmer Cárdenas' }));
    const hoja = screen.getByRole('dialog', { name: 'Editar técnico' });
    expect(within(hoja).getByLabelText('NOMBRE COMPLETO')).toHaveValue('Wilmer Cárdenas');
    expect(within(hoja).getByLabelText('DOCUMENTO')).toBeDisabled();
    fireEvent.click(within(hoja).getByRole('button', { name: 'GUARDAR CAMBIOS' }));
    await waitFor(() =>
      expect(tecnicoService.actualizarTecnico).toHaveBeenCalledWith(1, {
        nombre: 'Wilmer Cárdenas',
        documento: '1014778112',
        celular: '311 220 4471',
        especialidad: 'PINTOR',
      })
    );
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Editar técnico' })).not.toBeInTheDocument());
  });

  it('NUEVO TÉCNICO abre la hoja de registro', async () => {
    pintar();
    await screen.findByRole('list', { name: 'Técnicos registrados' });
    fireEvent.click(screen.getByRole('button', { name: 'NUEVO TÉCNICO' }));
    expect(screen.getByRole('dialog', { name: 'Registrar técnico' })).toBeInTheDocument();
  });

  it('ASESOR: solo lectura (sin acciones, sin alta, sin switch)', async () => {
    pintar('ASESOR');
    await screen.findByRole('list', { name: 'Técnicos registrados' });
    expect(screen.queryByRole('button', { name: /Editar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'NUEVO TÉCNICO' })).not.toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });
});

describe('TecnicosPage · escritorio', () => {
  it('mantiene la tabla y el formulario lateral', async () => {
    pintar();
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.getByText('Registrar técnico')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Técnicos registrados' })).not.toBeInTheDocument();
  });
});
