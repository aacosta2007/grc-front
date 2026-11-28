import { useEffect, useState } from 'react';

// Atributo que marca un destino donde se puede soltar (columna o chip del mapa de etapas).
export const ATRIBUTO_DESTINO = 'data-destino';

// Clave del destino bajo el punto (x, y), o null. El fantasma lleva pointer-events:none y no estorba.
export function destinoEnPunto(x, y) {
  if (typeof document === 'undefined' || typeof document.elementFromPoint !== 'function') return null;
  const el = document.elementFromPoint(x, y);
  const destino = el && typeof el.closest === 'function' ? el.closest(`[${ATRIBUTO_DESTINO}]`) : null;
  return destino ? destino.getAttribute(ATRIBUTO_DESTINO) : null;
}

const raf = (fn) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : 0);
const cancelRaf = (id) => {
  if (id && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id);
};

// Controlador imperativo (fuera de React): guarda la pulsación en curso y los listeners globales.
function crearControlador(setArrastre) {
  const st = {
    opc: {},
    press: null, // { item, x0, y0, pointerId }
    timer: 0,
    arrastrando: false,
    frame: 0,
    x: 0,
    y: 0,
    sobre: null,
    suprimirHasta: 0,
  };

  const esValido = (destino, item) => destino != null && (!st.opc.esValido || !!st.opc.esValido(destino, item));

  const publicar = () => {
    if (!st.press) return;
    setArrastre({ item: st.press.item, x: st.x, y: st.y, sobre: st.sobre, valido: esValido(st.sobre, st.press.item) });
  };

  const quitarListeners = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    document.removeEventListener('touchmove', onTouchMove);
  };

  const limpiar = () => {
    clearTimeout(st.timer);
    cancelRaf(st.frame);
    st.timer = 0;
    st.frame = 0;
    quitarListeners();
    if (st.arrastrando) st.suprimirHasta = Date.now() + 400;
    st.arrastrando = false;
    st.press = null;
    st.sobre = null;
  };

  // Auto-scroll horizontal cuando el dedo se acerca al borde del tablero
  const bucle = () => {
    if (!st.arrastrando) return;
    const cont = st.opc.contenedorRef && st.opc.contenedorRef.current;
    if (cont) {
      const r = cont.getBoundingClientRect();
      const borde = st.opc.borde ?? 48;
      const paso = st.opc.paso ?? 9;
      const antes = cont.scrollLeft;
      if (st.x > r.right - borde) cont.scrollLeft += paso;
      else if (st.x < r.left + borde) cont.scrollLeft -= paso;
      if (cont.scrollLeft !== antes) {
        const sobre = destinoEnPunto(st.x, st.y);
        if (sobre !== st.sobre) {
          st.sobre = sobre;
          publicar();
        }
      }
    }
    st.frame = raf(bucle);
  };

  const iniciar = () => {
    if (!st.press) return;
    st.arrastrando = true;
    try {
      navigator.vibrate?.(12);
    } catch {
      // Algunos navegadores bloquean la vibración sin gesto previo
    }
    st.x = st.press.x0;
    st.y = st.press.y0;
    st.sobre = destinoEnPunto(st.x, st.y);
    publicar();
    st.frame = raf(bucle);
  };

  const mismoPuntero = (e) => !st.press || st.press.pointerId == null || e.pointerId == null || e.pointerId === st.press.pointerId;

  function onMove(e) {
    if (!st.press || !mismoPuntero(e)) return;
    if (!st.arrastrando) {
      // Antes del umbral, moverse es desplazar: se cancela la pulsación larga
      const umbral = st.opc.umbral ?? 8;
      if (Math.hypot(e.clientX - st.press.x0, e.clientY - st.press.y0) > umbral) limpiar();
      return;
    }
    if (e.cancelable) e.preventDefault();
    st.x = e.clientX;
    st.y = e.clientY;
    st.sobre = destinoEnPunto(st.x, st.y);
    publicar();
  }

  function onUp(e) {
    if (!st.press || !mismoPuntero(e)) return;
    const { item } = st.press;
    const eraArrastre = st.arrastrando;
    let destino = null;
    if (eraArrastre) {
      const x = e.clientX ?? st.x;
      const y = e.clientY ?? st.y;
      destino = destinoEnPunto(x, y) ?? st.sobre;
    }
    limpiar();
    if (!eraArrastre) return;
    setArrastre(null);
    if (esValido(destino, item) && st.opc.onSoltar) st.opc.onSoltar(item, destino);
  }

  function onCancel() {
    const eraArrastre = st.arrastrando;
    limpiar();
    if (eraArrastre) setArrastre(null);
  }

  // Con el arrastre activo se bloquea el scroll nativo (si no, el navegador manda pointercancel)
  function onTouchMove(e) {
    if (st.arrastrando && e.cancelable) e.preventDefault();
  }

  return {
    configurar(opc) {
      st.opc = opc;
      if (!opc.activo && st.press) onCancel();
    },
    onPointerDown(item, e) {
      if (!st.opc.activo) return;
      if (e.button != null && e.button !== 0) return;
      if (e.isPrimary === false) return;
      limpiar();
      st.press = { item, x0: e.clientX, y0: e.clientY, pointerId: e.pointerId };
      st.timer = setTimeout(iniciar, st.opc.retardo ?? 300);
      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      document.addEventListener('touchmove', onTouchMove, { passive: false });
    },
    // El click que llega justo después de un arrastre no debe abrir la ficha
    suprimirClick: () => Date.now() < st.suprimirHasta,
    cancelar: onCancel,
    destruir() {
      clearTimeout(st.timer);
      cancelRaf(st.frame);
      quitarListeners();
      st.press = null;
      st.arrastrando = false;
    },
  };
}

/**
 * Arrastre táctil con Pointer Events (pulsación larga, estilo Trello).
 * - Pulsación de `retardo` ms sin moverse más de `umbral` px → empieza el arrastre (vibra).
 * - Si el dedo se mueve antes, se cancela y el navegador desplaza con normalidad.
 * - Los destinos se marcan con `data-destino="clave"`; al soltar en uno válido se llama onSoltar(item, clave).
 * - Cerca de los bordes de `contenedorRef` el contenedor se desplaza solo.
 *
 * Devuelve { arrastre: { item, x, y, sobre, valido } | null, propsArrastrable(item), suprimirClick(), cancelar() }.
 */
export default function useArrastreTactil({
  activo = true,
  contenedorRef,
  esValido,
  onSoltar,
  retardo = 300,
  umbral = 8,
  borde = 48,
  paso = 9,
} = {}) {
  const [arrastre, setArrastre] = useState(null);
  const [ctl] = useState(() => crearControlador(setArrastre));

  useEffect(() => {
    ctl.configurar({ activo, contenedorRef, esValido, onSoltar, retardo, umbral, borde, paso });
  });

  useEffect(() => () => ctl.destruir(), [ctl]);

  const propsArrastrable = (item) => ({
    onPointerDown: (e) => ctl.onPointerDown(item, e),
    // Android abre el menú contextual con la pulsación larga
    onContextMenu: (e) => {
      if (activo) e.preventDefault();
    },
  });

  return {
    arrastre: activo ? arrastre : null,
    propsArrastrable,
    suprimirClick: ctl.suprimirClick,
    cancelar: ctl.cancelar,
  };
}
