// Hoja "Más" de la barra inferior (móvil): Nueva orden, Valoración, Técnicos/Usuarios según el rol,
// Clientes (PRÓXIMO), la sesión activa y Cerrar sesión. Diseño: app.dc.html (sheet "mas").
import React from 'react';
import { Link } from 'react-router-dom';
import { BottomSheet } from '../mobile';
import { modulosParaNav, puedeAcceder, puedeEditarTecnicos } from '../../utils/permissions';

export default function MasSheet({ open, onClose, usuario, rol, tallerActivo = null, onNuevaOrden, onCerrarSesion }) {
  const modulos = modulosParaNav(rol, tallerActivo);
  const ids = new Set(modulos.map((m) => m.id));
  const usuarios = modulos.find((m) => m.id === 'usuarios' || m.id === 'usuarios-taller');

  return (
    <BottomSheet open={open} onClose={onClose} title="Más opciones" subtitle="Servimacromotor · GRC Colisión">
      {puedeAcceder(rol, 'nueva') && (
        <button type="button" className="grc-mas-nueva" onClick={onNuevaOrden}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M5 12h14" />
            <path d="M12 5v14" />
          </svg>
          NUEVA ORDEN
        </button>
      )}

      <div className="grc-mas-lista">
        {ids.has('valoracion') && (
          <Link to="/valoracion" className="grc-mas-fila" onClick={onClose}>
            <span>Valoración</span>
            <span className="grc-mas-nota" aria-hidden="true">
              ›
            </span>
          </Link>
        )}
        {ids.has('agendas') && (
          <Link to="/agendas" className="grc-mas-fila" onClick={onClose}>
            <span>Agendas</span>
            <span className="grc-mas-nota" aria-hidden="true">
              ›
            </span>
          </Link>
        )}
        {ids.has('tecnicos') && (
          <Link to="/tecnicos" className="grc-mas-fila" onClick={onClose}>
            <span>Técnicos</span>
            <span className="grc-mas-nota">
              {!puedeEditarTecnicos(rol) && 'SOLO LECTURA '}
              <span aria-hidden="true">›</span>
            </span>
          </Link>
        )}
        {usuarios && (
          <Link to={usuarios.path} className="grc-mas-fila" onClick={onClose}>
            <span>{usuarios.label}</span>
            <span className="grc-mas-nota" aria-hidden="true">
              ›
            </span>
          </Link>
        )}
        {ids.has('configuracion') && (
          <Link to="/configuracion" className="grc-mas-fila" onClick={onClose}>
            <span>Configuración</span>
            <span className="grc-mas-nota" aria-hidden="true">
              ›
            </span>
          </Link>
        )}
        <div className="grc-mas-fila is-disabled" aria-disabled="true">
          <span>Clientes</span>
          <span className="grc-mas-nota">PRÓXIMO</span>
        </div>
      </div>

      <div className="grc-mas-sesion">
        <div className="grc-mas-sesion-label">SESIÓN ACTIVA</div>
        <div className="grc-mas-sesion-nombre">{usuario.nombre}</div>
        <div className="grc-mas-sesion-correo">{usuario.correo}</div>
        <span className="grc-mas-sesion-rol">{usuario.rol}</span>
      </div>

      <button type="button" className="grc-mas-salir" onClick={onCerrarSesion}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="m16 17 5-5-5-5" />
          <path d="M21 12H9" />
        </svg>
        CERRAR SESIÓN
      </button>
    </BottomSheet>
  );
}
