import { useCallback, useSyncExternalStore } from 'react';

// Único breakpoint del sistema (mismo que Layout.css)
export const MQ_MOVIL = '(max-width: 900px)';

const hayMatchMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function';

// Devuelve si la media query se cumple y se actualiza al cambiar. Sin matchMedia (SSR, jsdom) → false.
export function useMediaQuery(query) {
  const suscribir = useCallback(
    (avisar) => {
      if (!hayMatchMedia()) return () => {};
      const mql = window.matchMedia(query);
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', avisar);
        return () => mql.removeEventListener('change', avisar);
      }
      // Safari < 14
      mql.addListener(avisar);
      return () => mql.removeListener(avisar);
    },
    [query]
  );
  const leer = () => (hayMatchMedia() ? window.matchMedia(query).matches : false);
  return useSyncExternalStore(suscribir, leer, () => false);
}

// true por debajo de 900 px
export function useEsMovil() {
  return useMediaQuery(MQ_MOVIL);
}

export default useMediaQuery;
