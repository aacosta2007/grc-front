// Primitivas de interfaz reutilizables. Usan las clases grc-* de styles/global.css.
import React, { useEffect } from 'react';

export function Button({ variant = 'primary', size, block, className = '', type = 'button', ...props }) {
  const cls = [
    'grc-btn',
    `grc-btn-${variant}`,
    size === 'sm' ? 'grc-btn-sm' : '',
    block ? 'grc-btn-block' : '',
    className,
  ].join(' ').trim();
  return <button type={type} className={cls} {...props} />;
}

export function Card({ className = '', children, ...props }) {
  return (
    <div className={`grc-card ${className}`.trim()} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ title, actions, children }) {
  return (
    <div className="grc-card-header">
      {title ? <span className="grc-panel-title">{title}</span> : children}
      {actions}
    </div>
  );
}

// Texto monoespaciado en mayúsculas (etiquetas, metadatos). Sin `size` usa los 10 px de .grc-mono
// (11 px en móvil); con `size` fija el tamaño en línea.
export function Mono({ color, size, style, children, ...props }) {
  return (
    <span className="grc-mono" style={{ color, fontSize: size, ...style }} {...props}>
      {children}
    </span>
  );
}

export function Tag({ color = 'var(--sub)', children }) {
  return (
    <span className="grc-tag" style={{ color }}>
      {children}
    </span>
  );
}

export function Dot({ color, size = 8 }) {
  return <span className="grc-dot" style={{ background: color, width: size, height: size }} />;
}

export function Field({ label, htmlFor, hint, children, style }) {
  return (
    <div style={style}>
      {label && <label htmlFor={htmlFor}>{label}</label>}
      {children}
      {hint && <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 5 }}>{hint}</div>}
    </div>
  );
}

export function Alert({ type = 'info', children, style }) {
  if (!children) return null;
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`grc-alert grc-alert-${type}`} style={style}>
      {children}
    </div>
  );
}

export function Spinner({ label = 'CARGANDO' }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '18px 4px' }}>
      <div className="grc-spinner" aria-hidden="true" />
      <Mono color="var(--muted)">{label}</Mono>
    </div>
  );
}

export function Empty({ children }) {
  return <div className="grc-empty">{children}</div>;
}

// Íconos de trazo del estado vacío (24×24, heredan el color).
const EMPTY_ICONS = {
  hoja: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </>
  ),
  inventario: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4V3h6v1M9 10l1.5 1.5L13 9M9 16h6" />
    </>
  ),
  nota: (
    <>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
      <path d="M8 9h8M8 13h5" />
    </>
  ),
  camara: (
    <>
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3Z" />
      <circle cx="12" cy="13" r="3" />
    </>
  ),
  persona: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  taller: (
    <>
      <path d="M3 21V9l9-6 9 6v12" />
      <path d="M8 21v-7h8v7M8 17h8" />
    </>
  ),
  llave: (
    <path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4Z" />
  ),
};

// Estado vacío de escritorio: tarjeta centrada con ícono, título, texto y acciones opcionales.
// `accion` / `secundaria`: { label, onClick }. `nota`: línea mono bajo los botones.
// `compacto`: sin borde ni ícono (filtros sin resultados); admite `secundaria` como enlace a otro filtro.
// `enTarjeta`: dentro de una grc-card (sin borde punteado propio).
export function EmptyState({ icon, titulo, texto, accion, secundaria, nota, compacto = false, enTarjeta = false }) {
  const icono = !compacto && icon && EMPTY_ICONS[icon];
  return (
    <div
      role="status"
      className={`grc-empty-state${compacto ? ' grc-empty-state--compacto' : ''}${enTarjeta ? ' grc-empty-state--tarjeta' : ''}`}
    >
      {icono && (
        <span className="grc-empty-state-icono" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {icono}
          </svg>
        </span>
      )}
      <h3 className="grc-empty-state-titulo">{titulo}</h3>
      {texto && <p className="grc-empty-state-texto">{texto}</p>}
      {compacto && secundaria && (
        <button type="button" className="grc-empty-state-enlace" onClick={secundaria.onClick}>
          {secundaria.label}
        </button>
      )}
      {!compacto && (accion || secundaria) && (
        <div className="grc-empty-state-acciones">
          {accion && <Button onClick={accion.onClick}>{accion.label}</Button>}
          {secundaria && (
            <Button variant="outline" onClick={secundaria.onClick}>
              {secundaria.label}
            </Button>
          )}
        </div>
      )}
      {nota && <div className="grc-empty-state-nota">{nota}</div>}
    </div>
  );
}

// Modal accesible: cierra con Escape y clic en el fondo.
export function Modal({ open, onClose, title, subtitle, children, width = 460, labelledBy = 'grc-modal-title' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="grc-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose && onClose()}>
      <div className="grc-modal" role="dialog" aria-modal="true" aria-labelledby={labelledBy} style={{ maxWidth: width }}>
        {title && (
          <div style={{ marginBottom: 14 }}>
            <div
              id={labelledBy}
              style={{ fontFamily: 'var(--font-condensed)', fontWeight: 700, fontSize: 22, letterSpacing: '0.02em', textTransform: 'uppercase' }}
            >
              {title}
            </div>
            {subtitle && <div style={{ fontSize: 13, color: 'var(--sub)', marginTop: 4, lineHeight: 1.45 }}>{subtitle}</div>}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

// Diálogo de confirmación simple (fechas de una sola vez, desactivar, etc.)
export function ConfirmDialog({ open, title, message, confirmLabel = 'CONFIRMAR', danger, busy, onConfirm, onCancel }) {
  return (
    <Modal open={open} onClose={busy ? undefined : onCancel} title={title} labelledBy="grc-confirm-title">
      <div style={{ fontSize: 13.5, color: 'var(--sub)', lineHeight: 1.5 }}>{message}</div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          CANCELAR
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy}>
          {busy ? 'PROCESANDO…' : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

// Buscador de placa (usado en Ficha y Valoración)
export function PlacaSearch({ value, onChange, onSearch, placeholder = 'ABC123', buttonLabel = 'BUSCAR', autoFocus }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSearch();
      }}
      style={{ display: 'flex', alignItems: 'stretch', maxWidth: 520, background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 8, overflow: 'hidden' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', padding: '0 12px', color: 'var(--line)' }} aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
      </div>
      <input
        aria-label="Placa del vehículo"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6))}
        placeholder={placeholder}
        style={{ flex: 1, minWidth: 0, border: 'none', background: 'transparent', borderRadius: 0, fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', outlineOffset: -2 }}
      />
      <button
        type="submit"
        style={{ background: 'var(--accent)', color: 'var(--bg)', border: 'none', borderRadius: 0, padding: '0 20px', fontWeight: 700, fontSize: 13.5, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}
      >
        {buttonLabel}
      </button>
    </form>
  );
}
