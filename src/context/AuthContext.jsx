import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import * as authService from '../services/authService';
import { getSession, getTallerActivo, setTallerActivo as guardarTallerActivo } from '../services/session';
import { ROLES } from '../utils/constants';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => (getSession() || {}).usuario || null);
  // Taller que el superadmin está visitando (null = consola global).
  const [tallerActivo, setTallerActivoState] = useState(() => getTallerActivo());

  const login = useCallback(async (correo, password) => {
    const { usuario: u } = await authService.login(correo, password);
    setUsuario(u);
    guardarTallerActivo(null);
    setTallerActivoState(null);
    return u;
  }, []);

  const logout = useCallback(() => {
    authService.logout();
    setUsuario(null);
    guardarTallerActivo(null);
    setTallerActivoState(null);
  }, []);

  const entrarTaller = useCallback((t) => {
    const activo = { id: t.idTaller ?? t.id, nombre: t.nombre };
    guardarTallerActivo(activo);
    setTallerActivoState(activo);
  }, []);

  const salirTaller = useCallback(() => {
    guardarTallerActivo(null);
    setTallerActivoState(null);
  }, []);

  // Taller propio del usuario (null para el superadmin).
  const taller = useMemo(
    () => (usuario && usuario.idTaller ? { id: usuario.idTaller, nombre: usuario.nombreTaller } : null),
    [usuario]
  );

  // Rol efectivo: el superadmin, mientras visita un taller, opera como ADMIN.
  const rol = useMemo(() => {
    if (!usuario) return null;
    const esSuper = usuario.rol === ROLES.SUPER_ADMIN;
    return esSuper && tallerActivo ? ROLES.ADMIN : usuario.rol;
  }, [usuario, tallerActivo]);

  const value = useMemo(
    () => ({ usuario, rol, taller, tallerActivo, login, logout, entrarTaller, salirTaller }),
    [usuario, rol, taller, tallerActivo, login, logout, entrarTaller, salirTaller]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// { usuario, rol (efectivo), taller (propio), tallerActivo ({id,nombre}|null),
//   login, logout, entrarTaller(t), salirTaller() }
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}
