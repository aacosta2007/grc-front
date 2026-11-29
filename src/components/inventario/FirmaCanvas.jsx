import React, { forwardRef, useCallback, useImperativeHandle, useRef } from 'react';

// Firma en pantalla con pointer events (dedo en tablet, lápiz o mouse), sin dependencias.
// El canvas queda transparente (el fondo claro es CSS) y se exporta como PNG.
// ref → { vacio(), limpiar(), aBlob(): Promise<Blob|null> } · onCambio(firmado: boolean)
const FirmaCanvas = forwardRef(function FirmaCanvas({ id, etiqueta, onCambio, disabled = false }, ref) {
  const canvasRef = useRef(null);
  const dibujando = useRef(false);
  const firmado = useRef(false);

  // Ajusta la resolución del canvas a su tamaño en pantalla (nítido en pantallas de alta densidad).
  // Cambiar width/height borra el dibujo, por eso solo se hace con el canvas vacío.
  const ajustar = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return null;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    const dpr = window.devicePixelRatio || 1;
    const r = c.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (!firmado.current && (c.width !== w || c.height !== h)) {
      c.width = w;
      c.height = h;
    }
    ctx.setTransform(c.width / Math.max(1, r.width), 0, 0, c.height / Math.max(1, r.height), 0, 0);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0D0D0D';
    ctx.fillStyle = '#0D0D0D';
    return ctx;
  }, []);

  const punto = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  const limpiar = useCallback(() => {
    const c = canvasRef.current;
    const ctx = c && c.getContext('2d');
    if (ctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
    }
    firmado.current = false;
    if (onCambio) onCambio(false);
  }, [onCambio]);

  useImperativeHandle(
    ref,
    () => ({
      vacio: () => !firmado.current,
      limpiar,
      aBlob: () =>
        new Promise((resolve) => {
          const c = canvasRef.current;
          if (!c || !firmado.current) return resolve(null);
          try {
            c.toBlob((b) => resolve(b), 'image/png');
          } catch {
            resolve(null);
          }
        }),
    }),
    [limpiar]
  );

  const onPointerDown = (e) => {
    if (disabled) return;
    const ctx = ajustar();
    if (!ctx) return;
    e.preventDefault();
    dibujando.current = true;
    if (canvasRef.current.setPointerCapture) canvasRef.current.setPointerCapture(e.pointerId);
    const [x, y] = punto(e);
    // Un toque sin mover también deja marca
    ctx.beginPath();
    ctx.arc(x, y, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, y);
    if (!firmado.current) {
      firmado.current = true;
      if (onCambio) onCambio(true);
    }
  };

  const onPointerMove = (e) => {
    if (!dibujando.current) return;
    const ctx = canvasRef.current.getContext('2d');
    const [x, y] = punto(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const terminar = () => {
    dibujando.current = false;
  };

  return (
    <div className="inv-firma">
      <div className="inv-firma-cab">
        <span className="inv-label" id={`${id}-label`}>
          {etiqueta}
        </span>
        <button type="button" className="inv-link" onClick={limpiar} disabled={disabled}>
          BORRAR
        </button>
      </div>
      <canvas
        ref={canvasRef}
        id={id}
        className="inv-firma-canvas"
        role="img"
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-ayuda`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={terminar}
        onPointerCancel={terminar}
        onPointerLeave={terminar}
      />
      <span id={`${id}-ayuda`} className="grc-visually-hidden">
        Firme con el dedo, un lápiz o el mouse dentro del recuadro.
      </span>
    </div>
  );
});

export default FirmaCanvas;
