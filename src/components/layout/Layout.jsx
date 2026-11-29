import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { modulosPara, puedeEditarTecnicos, esSuperAdmin } from '../../utils/permissions';
import { fmtHora } from '../../utils/format';
import { useEsMovil } from '../../hooks/useMediaQuery';
import { ConfirmDialog, Button } from '../ui';
import BottomNav from './BottomNav';
import MasSheet from './MasSheet';
import { rutaPadre, tipoPantalla, tituloPara } from './rutas';
import '../../styles/Layout.css';

function useReloj() {
  const [ahora, setAhora] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  return ahora;
}

export default function Layout() {
  const { usuario, logout, rol, tallerActivo, salirTaller } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const ahora = useReloj();
  const esMovil = useEsMovil();
  const [masAbierto, setMasAbierto] = useState(false);
  const [confirmarSalida, setConfirmarSalida] = useState(false);
  const { pathname } = location;
  const tipo = tipoPantalla(pathname);
  const esSuper = esSuperAdmin(usuario.rol);
  const enTaller = esSuper && Boolean(tallerActivo);
  const [titulo, subtitulo] = tituloPara(pathname, rol, esMovil);
  // En modo taller el módulo Usuarios (global) mostraría usuarios de todos los talleres.
  const modulos = modulosPara(rol).filter((m) => !(enTaller && m.id === 'usuarios'));

  // La hoja "Más" se cierra al navegar
  useEffect(() => setMasAbierto(false), [pathname]);

  const salir = () => {
    logout();
    navigate('/login', { replace: true });
  };

  // ← / ✕ del encabezado móvil: vuelve en el historial si se llegó desde la app; si no, a la ruta padre
  const volver = () => {
    const idx = typeof window !== 'undefined' && window.history.state ? window.history.state.idx : 0;
    if (idx > 0) navigate(-1);
    else navigate(rutaPadre(pathname) || '/alertas');
  };

  const pedirSalida = () => {
    setMasAbierto(false);
    setConfirmarSalida(true);
  };

  return (
    <div className={`grc-shell grc-shell-${tipo}`}>
      <aside className="grc-sidebar">
        <div className="grc-sidebar-brand">
          <div className="grc-brand-row">
            <div className="grc-brand-mark" />
            <div className="grc-brand-name">
              {enTaller ? tallerActivo.nombre : esSuper ? 'GRC' : usuario.nombreTaller || 'SERVIMACROMOTOR'}
            </div>
          </div>
          <div className="grc-brand-sub">{enTaller ? 'MODO SUPERADMIN' : esSuper ? 'CONSOLA GLOBAL' : 'GRC · COLISIÓN'}</div>
        </div>

        <nav className="grc-nav" aria-label="Módulos">
          {modulos.map((m) => (
            <NavLink key={m.id} to={m.path} className={({ isActive }) => `grc-nav-item ${isActive ? 'is-active' : ''}`}>
              <span>{m.label}</span>
              {m.id === 'tecnicos' && !puedeEditarTecnicos(rol) && <span className="grc-nav-note">LECTURA</span>}
            </NavLink>
          ))}
          {(!esSuper || enTaller) && (
            <div className="grc-nav-item is-disabled" aria-disabled="true">
              <span>Clientes</span>
              <span className="grc-nav-note">PRÓXIMO</span>
            </div>
          )}
        </nav>

        <div className="grc-sidebar-user">
          <div className="grc-brand-sub">SESIÓN ACTIVA</div>
          <div className="grc-user-name">{usuario.nombre}</div>
          <div className="grc-user-mail">{usuario.correo}</div>
          <span className="grc-role-badge">{usuario.rol}</span>
        </div>
      </aside>

      <main className="grc-main">
        <header className="grc-header">
          <div className="grc-header-left">
            {esMovil && tipo !== 'raiz' && (
              <button
                type="button"
                className="grc-back-btn"
                aria-label={tipo === 'tarea' ? 'Cerrar' : 'Volver'}
                onClick={volver}
              >
                {tipo === 'tarea' ? (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                ) : (
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="m15 18-6-6 6-6" />
                  </svg>
                )}
              </button>
            )}
            <div className="grc-header-titulos">
              <div className="grc-header-sub">{subtitulo}</div>
              <h1 className="grc-header-title">{titulo}</h1>
            </div>
          </div>
          {esMovil && tipo === 'raiz' && (
            <div className="grc-sync-movil">
              <span className="grc-dot" aria-hidden="true" />
              <span aria-hidden="true">SINC. {fmtHora(ahora)}</span>
              <span className="grc-visually-hidden">Sincronizado a las {fmtHora(ahora)}</span>
            </div>
          )}
          <div className="grc-header-actions">
            <div className="grc-sync grc-hide-mobile">
              <span className="grc-dot" style={{ background: 'var(--green)', width: 7, height: 7 }} />
              <span>SINCRONIZADO · {fmtHora(ahora)}</span>
            </div>
            {esSuper && !enTaller ? (
              <button className="grc-btn grc-btn-primary" onClick={() => navigate('/talleres')}>
                NUEVO TALLER
              </button>
            ) : (
              <button className="grc-btn grc-btn-primary" onClick={() => navigate('/nueva-orden')}>
                NUEVA ORDEN
              </button>
            )}
            {(!esSuper || enTaller) && <div className="grc-header-divider grc-hide-mobile" />}
            <button className="grc-btn grc-btn-outline" onClick={salir}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <path d="m16 17 5-5-5-5" />
                <path d="M21 12H9" />
              </svg>
              <span className="grc-hide-mobile">CERRAR SESIÓN</span>
            </button>
          </div>
        </header>

        <div className="grc-content">
          {enTaller && (
            <div className="grc-banner-taller" role="status">
              <span>
                Viendo taller <strong>{tallerActivo.nombre}</strong> (superadmin)
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  salirTaller();
                  navigate('/talleres');
                }}
              >
                SALIR
              </Button>
            </div>
          )}
          <Outlet />
        </div>
      </main>

      {/* Solo móvil: así el escritorio no consulta los críticos. En tareas no hay barra inferior. */}
      {esMovil && tipo !== 'tarea' && (!esSuper || enTaller) && (
        <BottomNav rol={rol} masAbierto={masAbierto} onMas={() => setMasAbierto(true)} />
      )}

      <MasSheet
        open={masAbierto}
        onClose={() => setMasAbierto(false)}
        usuario={usuario}
        rol={rol}
        ocultarUsuarios={enTaller}
        onNuevaOrden={() => {
          setMasAbierto(false);
          navigate('/nueva-orden');
        }}
        onCerrarSesion={pedirSalida}
      />

      <ConfirmDialog
        open={confirmarSalida}
        title="Cerrar sesión"
        message="Se cerrará tu sesión en este dispositivo. Para volver a entrar necesitarás tu correo y contraseña."
        confirmLabel="CERRAR SESIÓN"
        danger
        onConfirm={() => {
          setConfirmarSalida(false);
          salir();
        }}
        onCancel={() => setConfirmarSalida(false)}
      />
    </div>
  );
}
