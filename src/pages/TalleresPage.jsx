import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as tallerService from '../services/tallerService';
import { useAuth } from '../context/AuthContext';
import { Alert, Button, Card, CardHeader, ConfirmDialog, EmptyState, Field, Mono, Spinner, Tag } from '../components/ui';
import '../styles/Usuarios.css';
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

const FORM_VACIO = { nombre: '', rif: '', telefono: '', correo: '' };

// Consola global del superadmin: totales consolidados + lista de talleres con
// formulario de alta/edición al lado (mismo patrón que UsuariosPage).
export default function TalleresPage() {
  const navigate = useNavigate();
  const { entrarTaller } = useAuth();

  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const [editando, setEditando] = useState(null); // taller | null
  const [form, setForm] = useState(FORM_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [formError, setFormError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const [confirmar, setConfirmar] = useState(null); // { taller, tipo }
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

  const nuevoTaller = () => {
    setEditando(null);
    setForm(FORM_VACIO);
    setFormError(null);
    setSuccessMsg(null);
  };

  const onEditar = (t) => {
    setEditando(t);
    setForm({ nombre: t.nombre, rif: t.rif || '', telefono: t.telefono || '', correo: t.correo || '' });
    setFormError(null);
    setSuccessMsg(null);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);
    if (!form.nombre.trim()) {
      setFormError('El nombre del taller es obligatorio');
      return;
    }

    const msg = editando ? 'Taller actualizado correctamente.' : 'Taller creado correctamente.';
    setGuardando(true);
    try {
      if (editando) await tallerService.actualizarTaller(editando.idTaller, form);
      else await tallerService.crearTaller(form);
      nuevoTaller();
      setSuccessMsg(msg);
      await cargar();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const ejecutar = async () => {
    if (!confirmar) return;
    setProcesando(true);
    try {
      if (confirmar.tipo === 'suspender') await tallerService.suspenderTaller(confirmar.taller.idTaller);
      else await tallerService.reactivarTaller(confirmar.taller.idTaller);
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
  const talleresVisibles = data
    ? editando
      ? data.talleres.filter((t) => t.idTaller === editando.idTaller)
      : data.talleres
    : [];

  return (
    <div className="talleres-page">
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

          <div className="usuarios-grid">
            <Card>
              <CardHeader
                title={editando ? 'Taller en edición' : `Talleres (${talleresVisibles.length})`}
                actions={
                  <div className="usuarios-header-actions">
                    <Mono color="var(--sub)">{talleresVisibles.length} TALLERES</Mono>
                  </div>
                }
              />

              {talleresVisibles.length === 0 ? (
                <EmptyState
                  enTarjeta
                  icon="taller"
                  titulo="Aún no hay talleres"
                  texto="Registra el primer taller para empezar a crear sus usuarios y órdenes."
                  accion={{ label: 'REGISTRAR EL PRIMERO →', onClick: () => document.getElementById('taller-nombre')?.focus() }}
                />
              ) : (
                <div className="usuarios-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Taller</th>
                        <th>Contacto</th>
                        <th>Activas</th>
                        <th>Críticos</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {talleresVisibles.map((t) => (
                        <tr key={t.idTaller}>
                          <td>
                            <div className="talleres-nombre">{t.nombre}</div>
                            <Tag color={t.activo ? 'var(--green)' : 'var(--red)'}>
                              {t.activo ? 'ACTIVO' : 'SUSPENDIDO'}
                            </Tag>
                          </td>
                          <td style={{ color: 'var(--sub)', fontSize: 12.5 }}>
                            <div>{t.correo || '—'}</div>
                            <Mono color="var(--muted)">{t.telefono || '—'}</Mono>
                          </td>
                          <td className="grc-mono">{t.ordenesActivas}</td>
                          <td className="grc-mono">{t.criticos}</td>
                          <td>
                            <div className="usuarios-acciones">
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => {
                                  entrarTaller(t);
                                  navigate('/alertas');
                                }}
                              >
                                ENTRAR
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => navigate(`/talleres/${t.idTaller}/usuarios`)}>
                                USUARIOS
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => onEditar(t)}>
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

            <Card className="usuarios-form-card">
              <div className="usuarios-form-header">
                <span className="grc-panel-title">{editando ? 'Editar taller' : 'Registrar taller'}</span>
                {editando && (
                  <button type="button" className="usuarios-nuevo-btn" onClick={nuevoTaller}>
                    + NUEVO
                  </button>
                )}
              </div>

              {successMsg && (
                <div style={{ marginTop: 12 }}>
                  <Alert type="success">{successMsg}</Alert>
                </div>
              )}
              {formError && (
                <div style={{ marginTop: 12 }}>
                  <Alert type="error">{formError}</Alert>
                </div>
              )}

              <form onSubmit={onSubmit}>
                <Field label="NOMBRE" htmlFor="taller-nombre" style={{ marginTop: 14 }}>
                  <input
                    id="taller-nombre"
                    value={form.nombre}
                    onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                    maxLength={100}
                    required
                  />
                </Field>
                <Field label="RIF" htmlFor="taller-rif" style={{ marginTop: 13 }}>
                  <input
                    id="taller-rif"
                    value={form.rif}
                    onChange={(e) => setForm((f) => ({ ...f, rif: e.target.value }))}
                    maxLength={20}
                  />
                </Field>
                <Field label="TELÉFONO" htmlFor="taller-telefono" style={{ marginTop: 13 }}>
                  <input
                    id="taller-telefono"
                    value={form.telefono}
                    onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))}
                    maxLength={16}
                  />
                </Field>
                <Field label="CORREO" htmlFor="taller-correo" style={{ marginTop: 13 }}>
                  <input
                    id="taller-correo"
                    type="email"
                    inputMode="email"
                    value={form.correo}
                    onChange={(e) => setForm((f) => ({ ...f, correo: e.target.value }))}
                    maxLength={100}
                  />
                </Field>

                <Button type="submit" block disabled={guardando} style={{ marginTop: 16 }}>
                  {guardando ? 'GUARDANDO…' : editando ? 'GUARDAR CAMBIOS' : 'CREAR TALLER'}
                </Button>
              </form>
            </Card>
          </div>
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
