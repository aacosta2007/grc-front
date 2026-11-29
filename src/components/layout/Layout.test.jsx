import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Layout from './Layout';
import { useAuth } from '../../context/AuthContext';

vi.mock('../../services/dashboardService', () => ({
  getResumenDashboard: vi.fn(() => Promise.resolve({ criticos: 0 })),
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: vi.fn() }));

const logout = vi.fn();
const usuarioCon = (rol) => ({ id: 1, nombre: 'Laura Beltrán', correo: 'laura@taller.co', rol, activo: true });

// Simula una pantalla ≤900 px (o de escritorio con movil = false)
const matchMediaOriginal = window.matchMedia;
const simularPantalla = (movil) => {
  window.matchMedia = vi.fn((query) => ({
    matches: movil,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
};
beforeEach(() => simularPantalla(true));
afterEach(() => {
  window.matchMedia = matchMediaOriginal;
  vi.clearAllMocks();
});

function pintar(rol, ruta = '/alertas') {
  useAuth.mockReturnValue({ usuario: usuarioCon(rol), rol, logout });
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/alertas" element={<div>Página alertas</div>} />
          <Route path="/backlog" element={<div>Página backlog</div>} />
          <Route path="/ficha" element={<div>Página buscar</div>} />
          <Route path="/ficha/:idOrden" element={<div>Página ficha</div>} />
          <Route path="/tecnicos" element={<div>Página técnicos</div>} />
          <Route path="/usuarios" element={<div>Página usuarios</div>} />
          <Route path="/nueva-orden" element={<div>Página nueva</div>} />
        </Route>
        <Route path="/login" element={<div>Página login</div>} />
      </Routes>
    </MemoryRouter>
  );
}

const abrirMas = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Más' }));
  return screen.getByRole('dialog', { name: 'Más opciones' });
};

describe('Layout móvil', () => {
  it('raíz: título, indicador SINC. y sin botón de volver', () => {
    pintar('ADMIN');
    expect(screen.getByRole('heading', { level: 1, name: 'Alertas' })).toBeInTheDocument();
    expect(screen.getByText(/^SINC\. \d{2}:\d{2}$/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Volver' })).not.toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Navegación principal' })).toBeInTheDocument();
  });

  it('detalle: botón Volver que lleva a la ruta padre si no hay historial', () => {
    pintar('ADMIN', '/ficha/2481');
    expect(screen.getByRole('heading', { level: 1, name: 'Ficha' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(screen.getByText('Página buscar')).toBeInTheDocument();
  });

  it('tarea: botón Cerrar y sin barra inferior', () => {
    pintar('ADMIN', '/nueva-orden');
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Navegación principal' })).not.toBeInTheDocument();
  });

  it('hoja Más para ADMIN: Nueva orden, Técnicos, Usuarios, Clientes y la sesión', () => {
    pintar('ADMIN');
    const hoja = abrirMas();
    expect(screen.getByRole('button', { name: 'Más' })).toHaveAttribute('aria-expanded', 'true');
    expect(within(hoja).getByRole('button', { name: /NUEVA ORDEN/ })).toBeInTheDocument();
    expect(within(hoja).getByRole('link', { name: /Técnicos/ })).not.toHaveTextContent('LECTURA');
    expect(within(hoja).getByRole('link', { name: /Usuarios/ })).toBeInTheDocument();
    expect(within(hoja).getByText('Clientes').closest('[aria-disabled="true"]')).toBeInTheDocument();
    expect(within(hoja).getByText('laura@taller.co')).toBeInTheDocument();
  });

  it('hoja Más para GERENTE incluye Usuarios', () => {
    pintar('GERENTE');
    expect(within(abrirMas()).getByRole('link', { name: /Usuarios/ })).toBeInTheDocument();
  });

  it('hoja Más para ASESOR: sin Usuarios y Técnicos en solo lectura', () => {
    pintar('ASESOR');
    const hoja = abrirMas();
    expect(within(hoja).queryByRole('link', { name: /Usuarios/ })).not.toBeInTheDocument();
    expect(within(hoja).getByRole('link', { name: /Técnicos/ })).toHaveTextContent('SOLO LECTURA');
  });

  it('la hoja se cierra al navegar', () => {
    pintar('ADMIN');
    fireEvent.click(within(abrirMas()).getByRole('link', { name: /Técnicos/ }));
    expect(screen.getByText('Página técnicos')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Más opciones' })).not.toBeInTheDocument();
  });

  it('NUEVA ORDEN navega a la tarea y cierra la hoja', () => {
    pintar('ADMIN');
    fireEvent.click(within(abrirMas()).getByRole('button', { name: /NUEVA ORDEN/ }));
    expect(screen.getByText('Página nueva')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Más opciones' })).not.toBeInTheDocument();
  });

  it('cerrar sesión pide confirmación antes de logout()', () => {
    pintar('ADMIN');
    fireEvent.click(within(abrirMas()).getByRole('button', { name: /CERRAR SESIÓN/ }));
    expect(logout).not.toHaveBeenCalled();
    const confirmar = screen.getByRole('dialog', { name: 'Cerrar sesión' });

    fireEvent.click(within(confirmar).getByRole('button', { name: 'CANCELAR' }));
    expect(logout).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Cerrar sesión' })).not.toBeInTheDocument();

    fireEvent.click(within(abrirMas()).getByRole('button', { name: /CERRAR SESIÓN/ }));
    const dialogo = screen.getByRole('dialog', { name: 'Cerrar sesión' });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'CERRAR SESIÓN' }));
    expect(logout).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Página login')).toBeInTheDocument();
  });
});

describe('Layout escritorio', () => {
  it('mantiene barra lateral, NUEVA ORDEN y textos de escritorio; sin barra inferior', () => {
    simularPantalla(false);
    pintar('ADMIN', '/backlog');
    expect(screen.getByRole('navigation', { name: 'Módulos' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Navegación principal' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Backlog' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'NUEVA ORDEN' })).toBeInTheDocument();
  });
});

describe('Layout en modo taller (superadmin)', () => {
  it('el menú muestra "Usuarios del taller" apuntando al taller activo, no el Usuarios global', () => {
    simularPantalla(false);
    useAuth.mockReturnValue({
      usuario: usuarioCon('SUPER_ADMIN'),
      rol: 'ADMIN',
      tallerActivo: { id: 5, nombre: 'Taller Cinco' },
      salirTaller: vi.fn(),
      logout,
    });
    render(
      <MemoryRouter initialEntries={['/alertas']}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/alertas" element={<div>Página alertas</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: /Usuarios del taller/ })).toHaveAttribute('href', '/talleres/5/usuarios');
    expect(screen.queryByRole('link', { name: /^Usuarios$/ })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Taller Cinco');
  });
});
