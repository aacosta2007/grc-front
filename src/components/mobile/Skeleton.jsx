// Marcadores de carga que mantienen el layout (sustituyen al Spinner en listas).
import React from 'react';
import { Card } from '../ui';

const ANCHOS = ['60%', '90%', '70%', '80%', '50%'];

// `alto` y `ancho` aceptan un valor o una lista (se recorre por línea)
export function Skeleton({ lineas = 3, alto = 10, ancho }) {
  const de = (v, i, def) => (Array.isArray(v) ? v[i % v.length] : (v ?? def));
  return (
    <div className="grc-skeleton" aria-hidden="true">
      {Array.from({ length: lineas }, (_, i) => (
        <span key={i} className="grc-skeleton-linea" style={{ width: de(ancho, i, ANCHOS[i % ANCHOS.length]), height: de(alto, i, 10) }} />
      ))}
    </div>
  );
}

// Tarjeta de carga: primera línea más alta (título) y el resto como texto
export function SkeletonCard({ lineas = 3, label = 'Cargando…' }) {
  const altos = [14, ...Array(Math.max(lineas - 1, 0)).fill(10)];
  return (
    <Card className="grc-skeleton-card" role="status" aria-busy="true">
      <span className="grc-visually-hidden">{label}</span>
      <Skeleton lineas={lineas} alto={altos} />
    </Card>
  );
}

export default Skeleton;
