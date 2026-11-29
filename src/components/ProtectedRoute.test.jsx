import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import { useAuth } from '../context/AuthContext';

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));

function Ruta() {
  const { pathname } = useLocation();
  return <div data-testid="ruta">{pathname}</div>;
}

const usuarioCon = (rol) => ({ id: 1, nombre: 'Laura', correo: 'laura@taller.co', rol, activo: true });

function pintar({ usuario, tallerActivo = null, modulo, ruta }) {
  useAuth.mockReturnValue({ usuario, tallerActivo });
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route
          path={ruta}
          element={
            <ProtectedRoute modulo={modulo}>
              <div>Contenido {modulo}</div>
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Ruta />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('ProtectedRoute', () => {
  afterEach(() => vi.clearAllMocks());

  it('sin sesión va a /login', () => {
    pintar({ usuario: null, modulo: 'alertas', ruta: '/alertas' });
    expect(screen.getByTestId('ruta')).toHaveTextContent('/login');
  });

  it('superadmin en /talleres entra a la consola', () => {
    pintar({ usuario: usuarioCon('SUPER_ADMIN'), modulo: 'talleres', ruta: '/talleres' });
    expect(screen.getByText('Contenido talleres')).toBeInTheDocument();
  });

  it('superadmin en modo taller entra a un módulo de taller', () => {
    pintar({
      usuario: usuarioCon('SUPER_ADMIN'),
      tallerActivo: { id: 1, nombre: 'Taller Uno' },
      modulo: 'alertas',
      ruta: '/alertas',
    });
    expect(screen.getByText('Contenido alertas')).toBeInTheDocument();
  });

  it('superadmin sin modo taller en un módulo de taller va a /talleres (no a /no-autorizado)', () => {
    pintar({ usuario: usuarioCon('SUPER_ADMIN'), tallerActivo: null, modulo: 'alertas', ruta: '/alertas' });
    expect(screen.queryByText('Contenido alertas')).not.toBeInTheDocument();
    expect(screen.getByTestId('ruta')).toHaveTextContent('/talleres');
  });

  it('admin entra a /usuarios', () => {
    pintar({ usuario: usuarioCon('ADMIN'), modulo: 'usuarios', ruta: '/usuarios' });
    expect(screen.getByText('Contenido usuarios')).toBeInTheDocument();
  });

  it('asesor en /usuarios va a /no-autorizado', () => {
    pintar({ usuario: usuarioCon('ASESOR'), modulo: 'usuarios', ruta: '/usuarios' });
    expect(screen.getByTestId('ruta')).toHaveTextContent('/no-autorizado');
  });

  it('tecnico (sin acceso web) va a /no-autorizado', () => {
    pintar({ usuario: usuarioCon('TECNICO'), modulo: 'alertas', ruta: '/alertas' });
    expect(screen.getByTestId('ruta')).toHaveTextContent('/no-autorizado');
  });
});
