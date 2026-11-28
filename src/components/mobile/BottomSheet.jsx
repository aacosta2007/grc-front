// Hoja inferior en móvil (≤900 px) y modal centrado en escritorio, con la misma API que Modal
// más `footer`: las acciones quedan fijas al pie para que el teclado no tape "Guardar".
// La forma la decide el CSS (.grc-modal en global.css + .grc-sheet en mobile.css).
import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

const ENFOCABLES =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function BottomSheet({ open, onClose, title, subtitle, children, footer, labelledBy, width = 460 }) {
  const idAuto = useId();
  const tituloId = labelledBy || `grc-sheet-${idAuto}`;
  const dialogoRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Foco, Escape, ciclo de Tab y bloqueo del scroll del body mientras está abierta
  useEffect(() => {
    if (!open) return undefined;
    const previo = document.activeElement;
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogoRef.current?.focus();

    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (onCloseRef.current) {
          e.stopPropagation();
          onCloseRef.current();
        }
        return;
      }
      if (e.key !== 'Tab' || !dialogoRef.current) return;
      const items = [...dialogoRef.current.querySelectorAll(ENFOCABLES)];
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const primero = items[0];
      const ultimo = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === primero || document.activeElement === dialogoRef.current)) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflowPrevio;
      if (previo && typeof previo.focus === 'function') previo.focus();
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="grc-modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onCloseRef.current && onCloseRef.current()}
    >
      <div
        ref={dialogoRef}
        className="grc-modal grc-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? tituloId : undefined}
        tabIndex={-1}
        style={{ '--grc-sheet-w': `${width}px` }}
      >
        <div className="grc-sheet-asa" aria-hidden="true">
          <span />
        </div>
        {(title || onClose) && (
          <div className="grc-sheet-header">
            <div className="grc-sheet-titulos">
              {title && (
                <div id={tituloId} className="grc-sheet-title">
                  {title}
                </div>
              )}
              {subtitle && <div className="grc-sheet-subtitle">{subtitle}</div>}
            </div>
            {onClose && (
              <button type="button" className="grc-sheet-cerrar" aria-label="Cerrar" onClick={() => onCloseRef.current()}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            )}
          </div>
        )}
        <div className="grc-sheet-body">{children}</div>
        {footer && <div className="grc-sheet-footer">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}
