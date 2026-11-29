import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../ui';
import HojaInventario from './HojaInventario';

// Espera a que todas las <img> del contenedor estén cargadas y decodificadas
const imagenesListas = (raiz) =>
  Promise.all(
    [...raiz.querySelectorAll('img')].map((img) =>
      img.complete && img.naturalWidth
        ? (img.decode ? img.decode().catch(() => {}) : Promise.resolve())
        : new Promise((r) => {
            img.addEventListener('load', r, { once: true });
            img.addEventListener('error', r, { once: true });
          })
    )
  );

// Vista previa de la hoja (tamaño carta) sobre la app. Al imprimir, el CSS de @media print oculta
// todo lo demás (sidebar, encabezado, botones) y deja solo las hojas.
// No llama a window.print() hasta que cargaron las firmas y las fotos (object URLs de 2.4).
export default function VistaImpresion({ numero, acta, archivos, onCerrar }) {
  const hojasRef = useRef(null);
  const [preparando, setPreparando] = useState(false);

  useEffect(() => {
    document.body.classList.add('inv-imprimiendo');
    const onKey = (e) => {
      if (e.key === 'Escape') onCerrar();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('inv-imprimiendo');
      window.removeEventListener('keydown', onKey);
    };
  }, [onCerrar]);

  const imprimir = async () => {
    setPreparando(true);
    try {
      if (hojasRef.current) await imagenesListas(hojasRef.current);
      window.print();
    } finally {
      setPreparando(false);
    }
  };

  return createPortal(
    <div className="inv-print-portal" role="dialog" aria-modal="true" aria-labelledby="inv-print-titulo">
      <div className="inv-print-barra">
        <div>
          <div className="inv-label">VISTA PREVIA · CARTA</div>
          <div id="inv-print-titulo" className="inv-print-titulo">
            HOJA DE INVENTARIO · N.º {numero}
          </div>
        </div>
        <div className="inv-print-botones">
          <Button variant="outline" onClick={onCerrar}>
            CERRAR
          </Button>
          <Button variant="primary" onClick={imprimir} disabled={!archivos.listo || preparando}>
            {!archivos.listo ? 'CARGANDO FIRMAS…' : preparando ? 'PREPARANDO…' : 'IMPRIMIR / GUARDAR PDF'}
          </Button>
        </div>
      </div>
      <div className="inv-print-hojas" ref={hojasRef}>
        <HojaInventario numero={numero} acta={acta} archivos={archivos} />
      </div>
    </div>,
    document.body
  );
}
