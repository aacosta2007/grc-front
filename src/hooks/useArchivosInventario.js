import { useEffect, useState } from 'react';
import * as inventarioService from '../services/inventarioService';

const VACIO = { firmaTaller: null, firmaCliente: null, listo: false, error: '' };

// Descarga SOLO las dos firmas del acta (la hoja las necesita) con token, como blob, y las expone como
// object URLs. Las fotos no se piden aquí: se descargan al abrir el visor de fotos (VisorFotos).
// Se liberan al desmontar o al cambiar de acta. `listo` indica que terminaron las dos (bien o mal).
// { firmaTaller, firmaCliente, listo, error }
export default function useArchivosInventario(acta) {
  const [estado, setEstado] = useState(VACIO);
  const idInventario = acta ? acta.idInventario : null;

  useEffect(() => {
    if (idInventario == null) {
      setEstado(VACIO);
      return undefined;
    }
    let activo = true;
    const urls = [];
    setEstado(VACIO);
    Promise.allSettled([
      inventarioService.getFirmaBlob(idInventario, 'taller'),
      inventarioService.getFirmaBlob(idInventario, 'cliente'),
    ]).then((res) => {
      if (!activo) return;
      const aUrl = (r) => {
        if (r.status !== 'fulfilled' || !r.value) return null;
        const u = URL.createObjectURL(r.value);
        urls.push(u);
        return u;
      };
      const [t, c] = res;
      setEstado({
        firmaTaller: aUrl(t),
        firmaCliente: aUrl(c),
        listo: true,
        error: res.some((r) => r.status !== 'fulfilled') ? 'No se pudieron cargar las firmas del acta.' : '',
      });
    });
    return () => {
      activo = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [idInventario]);

  return estado;
}
