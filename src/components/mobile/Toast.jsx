// Confirmaciones breves junto a la acción: sobre la barra inferior en móvil, abajo al centro en escritorio.
// Sustituyen al <Alert type="success"> de arriba de la página en móvil.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ToastContext } from './toastContext';

const ICONOS = {
  exito: <path d="M20 6 9 17l-5-5" />,
  error: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v5" />
      <path d="M12 16.5v.01" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5" />
      <path d="M12 7.5v.01" />
    </>
  ),
};

export function Toast({ mensaje, tipo = 'exito' }) {
  const t = ICONOS[tipo] ? tipo : 'info';
  return (
    <div className={`grc-toast grc-toast-${t}`} role={t === 'error' ? 'alert' : 'status'}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
        {ICONOS[t]}
      </svg>
      <span>{mensaje}</span>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [actual, setActual] = useState(null);
  const timer = useRef(null);
  const secuencia = useRef(0);

  const ocultar = useCallback(() => {
    clearTimeout(timer.current);
    setActual(null);
  }, []);

  const mostrar = useCallback((mensaje, { tipo = 'exito', duracion = 3000 } = {}) => {
    clearTimeout(timer.current);
    secuencia.current += 1;
    const id = secuencia.current;
    setActual({ id, mensaje, tipo });
    timer.current = setTimeout(() => setActual((t) => (t && t.id === id ? null : t)), duracion);
    return id;
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const valor = useMemo(() => ({ mostrar, ocultar }), [mostrar, ocultar]);

  return (
    <ToastContext.Provider value={valor}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="grc-toast-zona">{actual && <Toast key={actual.id} mensaje={actual.mensaje} tipo={actual.tipo} />}</div>,
          document.body
        )}
    </ToastContext.Provider>
  );
}

export default ToastProvider;
