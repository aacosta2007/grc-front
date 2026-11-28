// Barra de navegación inferior (solo ≤900 px; en escritorio la oculta Layout.css).
// Destinos del prototipo diseno-referencia/movil/app.dc.html, filtrados por modulosPara(rol).
import React, { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { getResumenDashboard } from '../../services/dashboardService';
import { modulosPara, puedeAcceder } from '../../utils/permissions';
import { tipoPantalla } from './rutas';

// Cada cuánto se refresca la insignia de críticos mientras la app está abierta
const INTERVALO_CRITICOS_MS = 120000;

const Icono = ({ children, size = 22, grosor = 2 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={grosor} strokeLinecap="round" aria-hidden="true">
    {children}
  </svg>
);

const DESTINOS = [
  {
    id: 'alertas',
    label: 'Alertas',
    icono: (
      <Icono>
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </Icono>
    ),
  },
  {
    id: 'backlog',
    label: 'Tablero',
    icono: (
      <Icono>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M8 7v7" />
        <path d="M12 7v4" />
        <path d="M16 7v9" />
      </Icono>
    ),
  },
  {
    id: 'ficha',
    label: 'Placa',
    destacado: true,
    icono: (
      <Icono size={20} grosor={2.4}>
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </Icono>
    ),
  },
  {
    id: 'valoracion',
    label: 'Valoración',
    icono: (
      <Icono>
        <rect x="8" y="2" width="8" height="4" rx="1" />
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
        <path d="M12 11h4" />
        <path d="M12 16h4" />
        <path d="M8 11h.01" />
        <path d="M8 16h.01" />
      </Icono>
    ),
  },
];

// Nº de órdenes críticas para la insignia. Se recarga al entrar a una pantalla raíz y cada
// INTERVALO_CRITICOS_MS; cualquier error se ignora (la insignia simplemente no se muestra).
function useCriticos(activo) {
  const { pathname } = useLocation();
  const [criticos, setCriticos] = useState(0);
  const claveRaiz = tipoPantalla(pathname) === 'raiz' ? pathname : null;

  useEffect(() => {
    if (!activo) return undefined;
    let vigente = true;
    const cargar = () =>
      Promise.resolve()
        .then(() => getResumenDashboard())
        .then((r) => {
          if (vigente) setCriticos(Number((r && r.criticos) || 0));
        })
        .catch(() => {});
    cargar();
    const t = setInterval(cargar, INTERVALO_CRITICOS_MS);
    return () => {
      vigente = false;
      clearInterval(t);
    };
    // claveRaiz: solo recarga al cambiar de pantalla raíz, no en cada detalle
  }, [activo, claveRaiz]);

  return activo ? criticos : 0;
}

export default function BottomNav({ rol, onMas, masAbierto = false }) {
  const permitidos = new Set(modulosPara(rol).map((m) => m.id));
  const rutas = Object.fromEntries(modulosPara(rol).map((m) => [m.id, m.path]));
  const destinos = DESTINOS.filter((d) => permitidos.has(d.id));
  const criticos = useCriticos(puedeAcceder(rol, 'alertas'));

  return (
    <nav className="grc-bnav" aria-label="Navegación principal">
      {destinos.map((d) => (
        <NavLink
          key={d.id}
          to={rutas[d.id]}
          className={({ isActive }) => ['grc-bnav-item', d.destacado ? 'grc-bnav-destacado' : '', isActive ? 'is-active' : ''].filter(Boolean).join(' ')}
        >
          {d.destacado ? (
            <span className="grc-bnav-pill">{d.icono}</span>
          ) : (
            <span className="grc-bnav-icono">
              {d.icono}
              {d.id === 'alertas' && criticos > 0 && (
                <span className="grc-bnav-insignia" aria-hidden="true" data-testid="insignia-criticos">
                  {criticos > 99 ? '99+' : criticos}
                </span>
              )}
            </span>
          )}
          <span>{d.label}</span>
          {d.id === 'alertas' && criticos > 0 && (
            <span className="grc-visually-hidden">
              {`, ${criticos} ${criticos === 1 ? 'crítico' : 'críticos'}`}
            </span>
          )}
        </NavLink>
      ))}
      <button
        type="button"
        className={`grc-bnav-item ${masAbierto ? 'is-active' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={masAbierto}
        onClick={onMas}
      >
        <span className="grc-bnav-icono">
          <Icono>
            <path d="M4 6h16M4 12h16M4 18h16" />
          </Icono>
        </span>
        <span>Más</span>
      </button>
    </nav>
  );
}
