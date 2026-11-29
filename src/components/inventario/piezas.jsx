import React from 'react';
import { tipoDano, ordenarTipos } from '../../utils/inventario';

// Tarjeta de sección del acta (formulario y solo lectura)
export function Seccion({ titulo, extra, children, className = '' }) {
  const id = `inv-sec-${titulo.toLowerCase().replace(/[^a-záéíóúñ0-9]+/gi, '-')}`;
  return (
    <section className={`grc-card inv-card ${className}`.trim()} aria-labelledby={id}>
      <div className="inv-card-cab">
        <span id={id} className="inv-card-titulo">
          {titulo}
        </span>
        {extra}
      </div>
      <div className="inv-card-cuerpo">{children}</div>
    </section>
  );
}

// Datos del vehículo y del cliente, de solo lectura (salen de la orden o del acta).
// En la BD "modelo" guarda la línea (Duster) y "anio" el modelo (2020).
// kmId: id del input de kilometraje (solo en el formulario) para asociarle la etiqueta.
export function DatosVehiculo({ vehiculo = {}, cliente = {}, kilometraje, kmId }) {
  const celdas = [
    ['PLACA', vehiculo.placa, 'inv-dato-placa'],
    ['MARCA', vehiculo.marca],
    ['LÍNEA', vehiculo.modelo],
    ['MODELO', vehiculo.anio],
    ['COLOR', vehiculo.color],
    ['CLIENTE', cliente.nombre],
    ['C.C. / NIT', cliente.documento, 'inv-dato-mono'],
    ['CELULAR', cliente.celular, 'inv-dato-mono'],
  ];
  return (
    <dl className="inv-datos">
      {celdas.map(([label, valor, cls]) => (
        <div key={label} className="inv-dato">
          <dt className="inv-label">{label}</dt>
          <dd className={cls || ''}>{valor || '—'}</dd>
        </div>
      ))}
      <div className="inv-dato inv-dato-km">
        <dt className="inv-label">
          {kmId ? <label htmlFor={kmId}>KILOMETRAJE</label> : 'KILOMETRAJE'}
        </dt>
        <dd>{kilometraje}</dd>
      </div>
    </dl>
  );
}

// "Puerta del. der. · Golpe, Rayón" (una línea por pieza con todos sus tipos)
export function ListaDanos({ danos = [] }) {
  return (
    <ul className="inv-danos">
      {danos.map((d) => (
        <li key={d.idItemInventario}>
          <span>{d.nombre}</span>
          <span className="inv-danos-tipos">
            {ordenarTipos(d.tiposDano).map((t) => {
              const td = tipoDano(t);
              return (
                <span key={t} className="inv-mono" style={{ color: td.color }}>
                  {td.label.toUpperCase()}
                </span>
              );
            })}
          </span>
        </li>
      ))}
    </ul>
  );
}
