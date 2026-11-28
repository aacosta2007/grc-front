// Barra de acciones: en móvil queda fija abajo, sobre la barra de navegación inferior;
// en escritorio fluye en línea con el contenido. En móvil deja un espaciador para no tapar el final de la página.
import React from 'react';

export default function ActionBar({ children, sobreNav = true, className = '' }) {
  const cls = ['grc-action-bar', sobreNav ? '' : 'grc-action-bar-sin-nav', className].filter(Boolean).join(' ');
  return (
    <>
      <div className="grc-action-bar-espacio" aria-hidden="true" />
      <div className={cls}>{children}</div>
    </>
  );
}
