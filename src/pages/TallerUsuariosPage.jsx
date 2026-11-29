import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import * as tallerService from '../services/tallerService';
import { Alert, Button, Card, CardHeader, Empty, Field, Spinner, Tag } from '../components/ui';
import { ROLES_ASIGNABLES } from '../utils/constants';
import '../styles/Talleres.css';

const FORM_VACIO = { nombre: '', correo: '', rol: ROLES_ASIGNABLES[0], password: '' };
// Misma regla que el backend: mínimo 8, una mayúscula, una minúscula y un número.
const passwordValida = (v) => /^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z]).{8,}$/.test(v || '');

// Usuarios de un taller (vista del superadmin): lista y alta.
export default function TallerUsuariosPage() {
  const { id } = useParams();

  const [taller, setTaller] = useState(null);
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const [mostrarForm, setMostrarForm] = useState(false);
  const [form, setForm] = useState(FORM_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [formError, setFormError] = useState(null);

  const cargar = async () => {
    setCargando(true);
    setError(null);
    try {
      const [t, us] = await Promise.all([
        tallerService.getTaller(id),
        tallerService.getUsuariosDeTaller(id),
      ]);
      setTaller(t);
      setUsuarios(us);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const set = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    if (guardando) return;
    setFormError(null);
    if (!form.nombre.trim()) {
      setFormError('El nombre es obligatorio');
      return;
    }
    if (!passwordValida(form.password)) {
      setFormError('La contraseña debe tener mínimo 8 caracteres, una mayúscula, una minúscula y un número');
      return;
    }
    setGuardando(true);
    try {
      await tallerService.crearUsuarioEnTaller(id, form);
      setForm(FORM_VACIO);
      setMostrarForm(false);
      await cargar();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="talleres-page">
      <Alert type="info">
        {taller ? `Usuarios del taller ${taller.nombre}.` : 'Usuarios del taller.'}
      </Alert>

      {cargando && <Spinner label="CARGANDO USUARIOS" />}
      {!cargando && error && <Alert type="error">{error}</Alert>}

      {!cargando && !error && (
        <Card>
          <CardHeader
            title={`USUARIOS (${usuarios.length})`}
            actions={
              <Button size="sm" onClick={() => setMostrarForm((v) => !v)}>
                {mostrarForm ? 'CANCELAR' : 'NUEVO USUARIO'}
              </Button>
            }
          />

          {mostrarForm && (
            <form className="talleres-form" onSubmit={onSubmit} noValidate>
              <Field label="NOMBRE *" htmlFor="usuario-nombre">
                <input
                  id="usuario-nombre"
                  value={form.nombre}
                  onChange={set('nombre')}
                  maxLength={50}
                  disabled={guardando}
                  required
                />
              </Field>

              <Field label="CORREO *" htmlFor="usuario-correo">
                <input
                  id="usuario-correo"
                  type="email"
                  value={form.correo}
                  onChange={set('correo')}
                  maxLength={100}
                  disabled={guardando}
                  required
                />
              </Field>

              <div className="talleres-form-grid">
                <Field label="ROL *" htmlFor="usuario-rol">
                  <select id="usuario-rol" value={form.rol} onChange={set('rol')} disabled={guardando}>
                    {ROLES_ASIGNABLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="CONTRASEÑA *" htmlFor="usuario-password">
                  <input
                    id="usuario-password"
                    type="password"
                    autoComplete="new-password"
                    value={form.password}
                    onChange={set('password')}
                    disabled={guardando}
                    required
                  />
                </Field>
              </div>

              {formError && <Alert type="error">{formError}</Alert>}

              <div className="talleres-form-acciones">
                <Button type="submit" disabled={guardando}>
                  {guardando ? 'GUARDANDO…' : 'CREAR USUARIO'}
                </Button>
              </div>
            </form>
          )}

          {usuarios.length === 0 ? (
            <Empty>Este taller no tiene usuarios.</Empty>
          ) : (
            <div className="talleres-tabla-wrap">
              <table className="talleres-tabla">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Correo</th>
                    <th>Rol</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {usuarios.map((u) => (
                    <tr key={u.id}>
                      <td className="talleres-nombre">{u.nombre}</td>
                      <td>{u.correo}</td>
                      <td>
                        <Tag color="var(--sub)">{u.rol}</Tag>
                      </td>
                      <td>
                        <Tag color={u.activo ? 'var(--green)' : 'var(--red)'}>
                          {u.activo ? 'ACTIVO' : 'INACTIVO'}
                        </Tag>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
