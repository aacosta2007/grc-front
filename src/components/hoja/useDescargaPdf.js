import { useCallback, useState } from 'react';
import { useToast } from '../mobile';
import { descargarHojaPdf } from '../../utils/pdfHoja';

// DESCARGAR PDF de una hoja (inventario o valoración): { descargar(elementoHoja, nombreArchivo), generando }.
// Un fallo se avisa con un toast y no rompe la pantalla.
export default function useDescargaPdf() {
  const toast = useToast();
  const [generando, setGenerando] = useState(false);

  const descargar = useCallback(
    async (elementoHoja, nombreArchivo) => {
      setGenerando(true);
      try {
        await descargarHojaPdf(elementoHoja, nombreArchivo);
      } catch {
        toast.mostrar('No se pudo generar el PDF de la hoja. Intenta de nuevo.', { tipo: 'error' });
      } finally {
        setGenerando(false);
      }
    },
    [toast]
  );

  return { descargar, generando };
}
