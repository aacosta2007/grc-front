import { useEffect, useRef } from 'react';

// Comportamiento común de los visores a pantalla completa (hoja y fotos): bloquea el scroll del body,
// enfoca `focoRef` al abrir, devuelve el foco al cerrar y pasa cada tecla a `onTecla(evento)`.
export default function usePantallaCompleta(onTecla, focoRef) {
  const onTeclaRef = useRef(onTecla);

  useEffect(() => {
    onTeclaRef.current = onTecla;
  }, [onTecla]);

  useEffect(() => {
    const previo = document.activeElement;
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (focoRef && focoRef.current) focoRef.current.focus();
    const onKey = (e) => onTeclaRef.current(e);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflowPrevio;
      if (previo && typeof previo.focus === 'function') previo.focus();
    };
  }, [focoRef]);
}
