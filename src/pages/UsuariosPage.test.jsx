import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import UsuariosPage from './UsuariosPage';
import { useAuth } from '../context/AuthContext';
import * as usuarioService from '../services/usuarioService';

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../services/usuarioService', () => ({
  getUsuarios: vi.fn(),
  crearUsuario: vi.fn(),
  actualizarUsuario: vi.fn(),
  desactivarUsuario: vi.fn(),
  reactivarUsuario: vi.fn(),
}));

const YO = { id: 1, nombre: 'Laura Beltrán', correo: 'laura@taller.co', rol: 'ADMIN', activo: true };
const USUARIOS = [
  YO,
  { id: 2, nombre: 'Carlos Ruiz', correo: 'carlos@taller.co', rol: 'ASESOR', activo: true },
  { id: 3, nombre: 'Marta Díaz', correo: 'marta@taller.co', rol: 'GERENTE', activo: false },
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
  usuarioService.getUsuarios.mockResolvedValue(USUARIOS);
  useAuth.mockReturnValue({ usuario: YO, rol: 'ADMIN' });
});
afterEach(() => {
  window.matchMedia = matchMediaOriginal;
  vi.clearAllMocks();
});

describe('UsuariosPage · móvil', () => {
  beforeEach(() => simularPantalla(true));

  it('pinta tarjetas en vez de tabla y no deja desactivarse a sí mismo', async () => {
    render(<UsuariosPage />);
    const lista = await screen.findByRole('list', { name: 'Usuarios del sistema' });
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(within(lista).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Desactivar Laura Beltrán' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Desactivar Carlos Ruiz' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Reactivar Marta Díaz' })).toBeInTheDocument();
    expect(screen.getByText('INACTIVO')).toBeInTheDocument();
  });

  it('Editar abre la hoja con los datos del usuario', async () => {
    render(<UsuariosPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Carlos Ruiz' }));
    const hoja = screen.getByRole('dialog', { name: 'Editar usuario' });
    expect(within(hoja).getByLabelText('NOMBRE')).toHaveValue('Carlos Ruiz');
    expect(within(hoja).getByLabelText('CORREO')).toHaveValue('carlos@taller.co');
    expect(within(hoja).getByRole('button', { name: 'GUARDAR CAMBIOS' })).toBeInTheDocument();
    fireEvent.click(within(hoja).getByRole('button', { name: 'CANCELAR' }));
    expect(screen.queryByRole('dialog', { name: 'Editar usuario' })).not.toBeInTheDocument();
  });

  it('Mostrar inactivos es un switch que recarga la lista', async () => {
    render(<UsuariosPage />);
    await screen.findByRole('list', { name: 'Usuarios del sistema' });
    const sw = screen.getByRole('switch', { name: 'Mostrar inactivos' });
    fireEvent.click(sw);
    expect(usuarioService.getUsuarios).toHaveBeenLastCalledWith({ incluirInactivos: true });
  });
});

describe('UsuariosPage · escritorio', () => {
  it('mantiene la tabla', async () => {
    render(<UsuariosPage />);
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });
});
