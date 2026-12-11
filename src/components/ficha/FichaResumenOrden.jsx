import React from 'react';
import { fmtPlaca, fmtOrden, fmtFecha } from '../../utils/format';
import { etiquetaEstado } from '../../utils/ordenes';
import '../../styles/Ficha.css';

const ALERTA_LABEL = { vencido: 'ENTREGA VENCIDA', critico: 'CRÍTICO', proximo: 'PRÓXIMO A VENCER' };

// Tarjeta resumen de una orden (HU-22): días en taller, placa, estado/alerta, vehículo, orden,
// etapa y cliente. La usan la búsqueda de la ficha y la de valoración.
// tags: etiquetas extra junto al estado ([{ label, color }]); detalle: contenido bajo los campos;
// children: acciones (botones) a la derecha.
export default function FichaResumenOrden({ orden, tags = [], detalle, children }) {
  const alerta = orden.alerta || 'normal';
  const alertaLabel = ALERTA_LABEL[alerta];
  const alertaFg = alerta === 'proximo' ? 'var(--accent)' : 'var(--red)';

  const diasEnTaller = orden.diasEnTaller;
  const totalDonut = orden.diasEstimadoEntrega ? orden.diasEstimadoEntrega : 20;
  const pctDias = diasEnTaller != null ? Math.min(100, Math.round((diasEnTaller / totalDonut) * 100)) : 0;

  const vehiculo = orden.vehiculo || {};
  const cliente = orden.cliente || {};
  const campos = [
    {
      k: 'VEHÍCULO',
      v: `${vehiculo.marca || ''} ${vehiculo.modelo || ''}`.trim(),
      sub: [vehiculo.anio, vehiculo.color].filter(Boolean).join(' · '),
    },
    {
      k: 'ORDEN',
      v: fmtOrden(orden.numero ?? orden.id),
      sub: `Creada ${fmtFecha(orden.fechaCreacion)}`,
    },
    {
      k: 'ETAPA ACTUAL',
      v: orden.etapaActual || orden.columna || 'Sin ingreso al taller',
      sub: orden.fechaInicioEtapa ? `Desde ${fmtFecha(orden.fechaInicioEtapa)} · ${orden.diasEnEtapa} días` : '',
      fg: 'var(--accent)',
    },
    {
      k: 'CLIENTE',
      v: cliente.nombre,
      sub: cliente.celular,
    },
  ];

  return (
    <div className="ficha-resumen">
      <div
        className="ficha-donut"
        style={{ background: `conic-gradient(var(--accent) 0% ${pctDias}%, var(--line-soft) ${pctDias}% 100%)` }}
      >
        <div className="ficha-donut-inner">
          <div className="ficha-donut-num">{diasEnTaller != null ? `${diasEnTaller}d` : '—'}</div>
          <div className="ficha-donut-label">EN TALLER</div>
        </div>
      </div>

      <div className="ficha-resumen-cuerpo">
        <div className="ficha-resumen-titulo">
          <span className="grc-placa" style={{ fontSize: 30 }}>{fmtPlaca(orden.placa)}</span>
          <span className="ficha-tag-outline">{etiquetaEstado(orden)}</span>
          {alertaLabel && (
            <span className="ficha-tag-outline" style={{ color: alertaFg, borderColor: alertaFg }}>
              {alertaLabel}
            </span>
          )}
          {tags.map((t) => (
            <span key={t.label} className="ficha-tag-outline" style={t.color ? { color: t.color, borderColor: t.color } : undefined}>
              {t.label}
            </span>
          ))}
        </div>

        <div className="ficha-resumen-campos">
          {campos.map((c) => (
            <div key={c.k}>
              <div className="grc-mono grc-muted">{c.k}</div>
              <div className="ficha-resumen-valor" style={{ color: c.fg || 'var(--text)' }}>{c.v}</div>
              <div className="ficha-resumen-sub">{c.sub}</div>
            </div>
          ))}
        </div>
        {detalle}
      </div>

      {children}
    </div>
  );
}
