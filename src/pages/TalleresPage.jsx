import React, { useEffect, useState } from 'react';
import * as tallerService from '../services/tallerService';
import { Alert, Card, CardHeader, Empty, Mono, Spinner, Tag } from '../components/ui';
import '../styles/Talleres.css';

// Consola global del superadmin. En esta fase solo lista los talleres;
// la creación/edición y la gestión de sus usuarios llegan en la siguiente.
export default function TalleresPage() {
  const [talleres, setTalleres] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    tallerService
      .getTalleres()
      .then((data) => {
        if (vigente) setTalleres(data);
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
        Consola global del superadministrador. Aquí se administran los talleres del sistema.
      </Alert>

      <Card>
        <CardHeader title={`TALLERES (${talleres.length})`} />

        {cargando && <Spinner label="CARGANDO TALLERES" />}
        {!cargando && error && <Alert type="error">{error}</Alert>}
        {!cargando && !error && talleres.length === 0 && <Empty>No hay talleres registrados.</Empty>}

        {!cargando && !error && talleres.length > 0 && (
          <div className="talleres-tabla-wrap">
            <table className="talleres-tabla">
              <thead>
                <tr>
                  <th>Taller</th>
                  <th>RIF</th>
                  <th>Contacto</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {talleres.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <div className="talleres-nombre">{t.nombre}</div>
                      <Mono color="var(--muted)">#{t.id}</Mono>
                    </td>
                    <td className="grc-mono">{t.rif || '—'}</td>
                    <td>
                      <div>{t.correo || '—'}</div>
                      <Mono color="var(--muted)">{t.telefono || '—'}</Mono>
                    </td>
                    <td>
                      <Tag color={t.activo ? 'var(--green)' : 'var(--red)'}>
                        {t.activo ? 'ACTIVO' : 'SUSPENDIDO'}
                      </Tag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
