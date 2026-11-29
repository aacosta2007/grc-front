import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as tallerService from '../services/tallerService';
import { Alert, Button, Card, CardHeader, ConfirmDialog, Empty, Spinner, Tag } from '../components/ui';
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

// Consola global del superadmin: métricas consolidadas, alta/edición de talleres,
// suspensión y acceso a los usuarios de cada taller.
export default function TalleresPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [confirmar, setConfirmar] = useState(null); // { taller, tipo: 'suspender' | 'reactivar' }
  const [procesando, setProcesando] = useState(false);

  const cargar = async () => {
    setCargando(true);
    setError(null);
    try {
      setData(await tallerService.getDashboard());
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const ejecutar = async () => {
    if (!confirmar) return;
    setProcesando(true);
    setAviso(null);
    try {
      if (confirmar.tipo === 'suspender') await tallerService.suspenderTaller(confirmar.taller.idTaller);
      else await tallerService.reactivarTaller(confirmar.taller.idTaller);
      setAviso(confirmar.tipo === 'suspender' ? 'Taller suspendido.' : 'Taller reactivado.');
      setConfirmar(null);
      await cargar();
    } catch (err) {
      setError(err.message);
      setConfirmar(null);
    } finally {
      setProcesando(false);
    }
  };

  const esSuspender = confirmar && confirmar.tipo === 'suspender';

  return (
    <div className="talleres-page">
      <div className="talleres-encabezado">
        <Alert type="info">Consola global del superadministrador · métricas en vivo de todos los talleres.</Alert>
        <Button onClick={() => navigate('/talleres/nuevo')}>NUEVO TALLER</Button>
      </div>

      {aviso && <Alert type="success">{aviso}</Alert>}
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
                      <th>Acciones</th>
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
                        <td>
                          <div className="talleres-acciones">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => navigate(`/talleres/${t.idTaller}/usuarios`)}
                            >
                              USUARIOS
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => navigate(`/talleres/${t.idTaller}/editar`)}
                            >
                              EDITAR
                            </Button>
                            {t.activo ? (
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => setConfirmar({ taller: t, tipo: 'suspender' })}
                              >
                                SUSPENDER
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => setConfirmar({ taller: t, tipo: 'reactivar' })}
                              >
                                REACTIVAR
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      <ConfirmDialog
        open={Boolean(confirmar)}
        title={esSuspender ? 'Suspender taller' : 'Reactivar taller'}
        message={
          confirmar
            ? esSuspender
              ? `Se suspenderá "${confirmar.taller.nombre}". Sus usuarios no podrán iniciar sesión.`
              : `Se reactivará "${confirmar.taller.nombre}". Sus usuarios podrán volver a iniciar sesión.`
            : ''
        }
        confirmLabel={esSuspender ? 'SUSPENDER' : 'REACTIVAR'}
        danger={Boolean(esSuspender)}
        busy={procesando}
        onConfirm={ejecutar}
        onCancel={() => setConfirmar(null)}
      />
    </div>
  );
}
