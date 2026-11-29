import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import * as authService from '../services/authService';
import { getSession } from '../services/session';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => (getSession() || {}).usuario || null);

  const login = useCallback(async (correo, password) => {
    const { usuario: u } = await authService.login(correo, password);
    setUsuario(u);
    return u;
  }, []);

  const logout = useCallback(() => {
    authService.logout();
    setUsuario(null);
  }, []);

  // Taller de la sesión (null para el superadmin).
  const taller = useMemo(
    () => (usuario && usuario.idTaller ? { id: usuario.idTaller, nombre: usuario.nombreTaller } : null),
    [usuario]
  );

  const value = useMemo(
    () => ({ usuario, rol: usuario ? usuario.rol : null, taller, login, logout }),
    [usuario, taller, login, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// { usuario: {id,nombre,correo,rol,activo,idTaller,nombreTaller} | null,
//   rol, taller: {id,nombre} | null, login(correo, password), logout() }
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}
