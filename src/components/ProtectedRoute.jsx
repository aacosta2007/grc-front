import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { puedeAcceder, tieneAccesoWeb } from '../utils/permissions';

// Sin sesión → /login. Con sesión pero sin permiso para el módulo → /no-autorizado.
// Usa el rol efectivo: el superadmin visita un taller como ADMIN.
export default function ProtectedRoute({ modulo, children }) {
  const { usuario, rol } = useAuth();
  const location = useLocation();

  if (!usuario) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!tieneAccesoWeb(rol)) return <Navigate to="/no-autorizado" replace />;
  if (modulo && !puedeAcceder(rol, modulo)) return <Navigate to="/no-autorizado" replace />;

  return children || <Outlet />;
}
