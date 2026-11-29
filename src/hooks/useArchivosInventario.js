import { useEffect, useState } from 'react';
import * as inventarioService from '../services/inventarioService';

const VACIO = { firmaTaller: null, firmaCliente: null, fotos: [], listo: false, error: '' };

// Descarga las firmas y las fotos de un acta (con token, como blob) y las expone como object URLs.
// Se liberan al desmontar o al cambiar de acta. `listo` indica que terminaron todas (bien o mal).
// { firmaTaller, firmaCliente, fotos: [{ id, nombre, url }], listo, error }
export default function useArchivosInventario(acta) {
  const [estado, setEstado] = useState(VACIO);
  const idInventario = acta ? acta.idInventario : null;
  const imagenes = acta ? acta.imagenes : null;

  useEffect(() => {
    if (idInventario == null) {
      setEstado(VACIO);
      return undefined;
    }
    let activo = true;
    const urls = [];
    setEstado(VACIO);
    const lista = imagenes || [];
    Promise.allSettled([
      inventarioService.getFirmaBlob(idInventario, 'taller'),
      inventarioService.getFirmaBlob(idInventario, 'cliente'),
      ...lista.map((img) => inventarioService.getImagenBlob(img.id)),
    ]).then((res) => {
      if (!activo) return;
      const aUrl = (r) => {
        if (r.status !== 'fulfilled' || !r.value) return null;
        const u = URL.createObjectURL(r.value);
        urls.push(u);
        return u;
      };
      const [t, c, ...fotos] = res;
      setEstado({
        firmaTaller: aUrl(t),
        firmaCliente: aUrl(c),
        fotos: fotos.map((r, i) => ({ id: lista[i].id, nombre: lista[i].nombre, url: aUrl(r) })).filter((f) => f.url),
        listo: true,
        error: res.some((r) => r.status !== 'fulfilled') ? 'No se pudieron cargar algunas imágenes del acta.' : '',
      });
    });
    return () => {
      activo = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [idInventario, imagenes]);

  return estado;
}
