import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/layout/Layout';
import { ToastProvider } from './components/mobile';
import { esSuperAdmin } from './utils/permissions';

import LoginPage from './pages/LoginPage';
import AlertasPage from './pages/AlertasPage';
import AvisosPage from './pages/AvisosPage';
import BacklogPage from './pages/BacklogPage';
import FichaBuscarPage from './pages/FichaBuscarPage';
import FichaOrdenPage from './pages/FichaOrdenPage';
import NuevaOrdenPage from './pages/NuevaOrdenPage';
import ValoracionPage from './pages/ValoracionPage';
import ValoracionOrdenPage from './pages/ValoracionOrdenPage';
import TecnicosPage from './pages/TecnicosPage';
import UsuariosPage from './pages/UsuariosPage';
import TalleresPage from './pages/TalleresPage';
import TallerFormPage from './pages/TallerFormPage';
import TallerUsuariosPage from './pages/TallerUsuariosPage';
import NoAutorizadoPage from './pages/NoAutorizadoPage';

function RaizRedirect() {
  const { usuario } = useAuth();
  if (!usuario) return <Navigate to="/login" replace />;
  return <Navigate to={esSuperAdmin(usuario.rol) ? '/talleres' : '/alertas'} replace />;
}

// Envuelve una página con el control de acceso de su módulo
const conAcceso = (modulo, element) => <ProtectedRoute modulo={modulo}>{element}</ProtectedRoute>;

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/no-autorizado" element={<NoAutorizadoPage />} />

          <Route element={<ProtectedRoute />}>
            {/* ToastProvider: useToast() disponible en todas las páginas protegidas */}
            <Route
              element={
                <ToastProvider>
                  <Layout />
                </ToastProvider>
              }
            >
              <Route path="/talleres" element={conAcceso('talleres', <TalleresPage />)} />
              <Route path="/talleres/nuevo" element={conAcceso('talleres', <TallerFormPage />)} />
              <Route path="/talleres/:id/editar" element={conAcceso('talleres', <TallerFormPage />)} />
              <Route path="/talleres/:id/usuarios" element={conAcceso('talleres', <TallerUsuariosPage />)} />
              <Route path="/alertas" element={conAcceso('alertas', <AlertasPage />)} />
              <Route path="/alertas/avisos/:tipo" element={conAcceso('alertas', <AvisosPage />)} />
              <Route path="/backlog" element={conAcceso('backlog', <BacklogPage />)} />
              <Route path="/ficha" element={conAcceso('ficha', <FichaBuscarPage />)} />
              <Route path="/ficha/:idOrden" element={conAcceso('ficha', <FichaOrdenPage />)} />
              <Route path="/nueva-orden" element={conAcceso('nueva', <NuevaOrdenPage />)} />
              <Route path="/valoracion" element={conAcceso('valoracion', <ValoracionPage />)} />
              <Route path="/valoracion/:idOrden" element={conAcceso('valoracion', <ValoracionOrdenPage />)} />
              <Route path="/tecnicos" element={conAcceso('tecnicos', <TecnicosPage />)} />
              <Route path="/usuarios" element={conAcceso('usuarios', <UsuariosPage />)} />
            </Route>
          </Route>

          <Route path="*" element={<RaizRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
