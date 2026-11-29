import React, { useEffect, useState } from 'react';
import * as tallerService from '../services/tallerService';
import { Alert, Card, CardHeader, Empty, Spinner, Tag } from '../components/ui';
import '../styles/Talleres.css';

const TOTALES = [
  ['ordenesActivas', 'ÓRDENES ACTIVAS'],
  ['enTaller', 'EN TALLER'],
  ['fuera', 'FUERA DEL TALLER'],
  ['criticos', 'CRÍTICOS'],
  ['vencidos', 'VENCIDOS'],
  ['proximos', 'PRÓXIMOS A VENCER'],
  ['enProceso', 'EN PROCESO'],
  ['entregadasMes', 'ENTREGADAS DEL MES'],
];

// Consola global del superadmin: métricas consolidadas y por taller.
// La creación/edición de talleres y sus usuarios llegan en la siguiente fase.
export default function TalleresPage() {
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    tallerService
      .getDashboard()
      .then((d) => {
        if (vigente) setData(d);
      })
      .catch((err) => {
        if (vigente) setError(err.message);
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, []);

  return (
    <div className="talleres-page">
      <Alert type="info">
        Consola global del superadministrador · métricas en vivo de todos los talleres.
      </Alert>

      {cargando && <Spinner label="CARGANDO DASHBOARD" />}
      {!cargando && error && <Alert type="error">{error}</Alert>}

      {!cargando && !error && data && (
        <>
          <div className="talleres-totales">
            {TOTALES.map(([clave, label]) => (
              <div className="talleres-total" key={clave}>
                <div className="talleres-total-valor">{data[clave] ?? 0}</div>
                <div className="talleres-total-label">{label}</div>
              </div>
            ))}
          </div>

          <Card>
            <CardHeader title={`TALLERES (${data.talleres.length})`} />

            {data.talleres.length === 0 && <Empty>No hay talleres registrados.</Empty>}

            {data.talleres.length > 0 && (
              <div className="talleres-tabla-wrap">
                <table className="talleres-tabla">
                  <thead>
                    <tr>
                      <th>Taller</th>
                      <th className="num">Activas</th>
                      <th className="num">En taller</th>
                      <th className="num">Fuera</th>
                      <th className="num">Críticos</th>
                      <th className="num">Vencidos</th>
                      <th className="num">Próximos</th>
                      <th className="num">Entregadas (mes)</th>
                      <th className="num">Usuarios</th>
                      <th className="num">Técnicos</th>
                      <th className="num">Vehículos</th>
                      <th className="num">Clientes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.talleres.map((t) => (
                      <tr key={t.idTaller}>
                        <td>
                          <div className="talleres-nombre">{t.nombre}</div>
                          <Tag color={t.activo ? 'var(--green)' : 'var(--red)'}>
                            {t.activo ? 'ACTIVO' : 'SUSPENDIDO'}
                          </Tag>
                        </td>
                        <td className="num">{t.ordenesActivas}</td>
                        <td className="num">{t.enTaller}</td>
                        <td className="num">{t.fuera}</td>
                        <td className="num">{t.criticos}</td>
                        <td className="num">{t.vencidos}</td>
                        <td className="num">{t.proximos}</td>
                        <td className="num">{t.entregadasMes}</td>
                        <td className="num">{t.usuariosActivos}</td>
                        <td className="num">{t.tecnicosActivos}</td>
                        <td className="num">{t.vehiculos}</td>
                        <td className="num">{t.clientes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
