import React from 'react';
import { ZONAS_DIAGRAMA, tipoDano, textoTipos } from '../../utils/inventario';

// Etiquetas R / A / G / X de una pieza
export function EtiquetasDano({ tipos = [] }) {
  if (!tipos.length) return null;
  return (
    <span className="inv-etiquetas" aria-hidden="true">
      {tipos.map((t) => {
        const td = tipoDano(t);
        return (
          <span key={t} className="inv-etiqueta" style={{ background: td.color }}>
            {td.corto}
          </span>
        );
      })}
    </span>
  );
}

// Diagrama de carrocería (vista superior) con las 13 zonas.
//   zonas: [{ key, codigo, nombre, tipos: [] }] (las que falten se pintan sin daño)
//   onTocar(key): si viene, las zonas son botones; si no, el diagrama es de solo lectura.
//   variante: 'pantalla' (tema oscuro) | 'impresa' (hoja blanca con verde)
export default function DiagramaCarroceria({ zonas = [], onTocar, variante = 'pantalla', disabled = false }) {
  const porCodigo = Object.fromEntries(zonas.map((z) => [z.codigo, z]));
  return (
    <div className={`inv-diagrama inv-diagrama-${variante}`}>
      <div className="inv-diagrama-rumbo">▲ FRENTE</div>
      <div className="inv-diagrama-grid">
        {ZONAS_DIAGRAMA.map((z) => {
          const pieza = porCodigo[z.codigo] || { codigo: z.codigo, nombre: z.corto, tipos: [] };
          const tipos = pieza.tipos || [];
          const marcada = tipos.length > 0;
          const contenido = (
            <>
              <span className="inv-zona-corto">{z.corto}</span>
              <EtiquetasDano tipos={tipos} />
            </>
          );
          const estilo = { gridArea: z.area, borderRadius: z.radio };
          const cls = `inv-zona${marcada ? ' is-marcada' : ''}`;
          const etiqueta = `${pieza.nombre}: ${marcada ? textoTipos(tipos) : 'sin daño'}`;
          if (onTocar && pieza.key != null) {
            return (
              <button
                key={z.codigo}
                type="button"
                className={cls}
                style={estilo}
                title={pieza.nombre}
                aria-label={etiqueta}
                disabled={disabled}
                onClick={() => onTocar(pieza.key)}
              >
                {contenido}
              </button>
            );
          }
          return (
            <div key={z.codigo} className={cls} style={estilo} title={pieza.nombre} role="img" aria-label={etiqueta}>
              {contenido}
            </div>
          );
        })}
      </div>
      <div className="inv-diagrama-rumbo">ATRÁS ▼</div>
    </div>
  );
}
