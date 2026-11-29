import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { esSuperAdmin, puedeAcceder, tieneAccesoWeb } from '../utils/permissions';

// Sin sesión → /login. Con sesión pero sin permiso para el módulo → /no-autorizado.
// El superadmin NUNCA cae en /no-autorizado: en modo global su único destino es la
// consola (/talleres); en modo taller accede a los módulos de taller. Así el guard no
// depende del "rol efectivo" (que cambia a ADMIN al entrar a un taller) y no se desfasa
// de la ruta durante la transición ENTRAR/SALIR.
export default function ProtectedRoute({ modulo, children }) {
  const { usuario, tallerActivo } = useAuth();
  const location = useLocation();

  if (!usuario) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!tieneAccesoWeb(usuario.rol)) return <Navigate to="/no-autorizado" replace />;

  // Superadmin: consola global siempre; módulos de taller solo en modo taller.
  // Sin taller y en un módulo de taller → a la consola (no a /no-autorizado).
  if (esSuperAdmin(usuario.rol)) {
    if (!modulo || modulo === 'talleres') return children || <Outlet />;
    if (tallerActivo) return children || <Outlet />;
    return <Navigate to="/talleres" replace />;
  }

  if (modulo && !puedeAcceder(usuario.rol, modulo)) return <Navigate to="/no-autorizado" replace />;

  return children || <Outlet />;
}
