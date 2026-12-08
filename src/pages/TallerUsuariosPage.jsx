import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import * as tallerService from '../services/tallerService';
import * as usuarioService from '../services/usuarioService';
import { Alert, Button, Card, CardHeader, ConfirmDialog, EmptyState, Field, Mono, Spinner, Tag } from '../components/ui';
import { ROLES_ASIGNABLES } from '../utils/constants';
import '../styles/Usuarios.css';
import '../styles/Talleres.css';

const FORM_VACIO = { nombre: '', correo: '', rol: ROLES_ASIGNABLES[0], password: '', passwordConfirm: '' };

// Misma regla que el backend: mínimo 8, una mayúscula, una minúscula y un número.
const passwordValida = (value) => /^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z]).{8,}$/.test(value || '');

// Usuarios de un taller vistos por el superadmin: réplica de UsuariosPage.
export default function TallerUsuariosPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [taller, setTaller] = useState(null);
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [mostrarInactivos, setMostrarInactivos] = useState(false);

  const [editando, setEditando] = useState(null); // usuario | null
  const [form, setForm] = useState(FORM_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [formError, setFormError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const [confirmar, setConfirmar] = useState(null); // usuario a desactivar
  const [procesando, setProcesando] = useState(false);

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

  const visibles = mostrarInactivos ? usuarios : usuarios.filter((u) => u.activo);

  const nuevoUsuario = () => {
    setEditando(null);
    setForm(FORM_VACIO);
    setFormError(null);
    setSuccessMsg(null);
  };

  const onEditar = (u) => {
    setEditando(u);
    setForm({ nombre: u.nombre, correo: u.correo, rol: u.rol, password: '', passwordConfirm: '' });
    setFormError(null);
    setSuccessMsg(null);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);

    const nombre = form.nombre.trim();
    const correo = form.correo.trim();
    if (!nombre || !correo || !form.rol) {
      setFormError('Completa nombre, correo y rol.');
      return;
    }
    const cambiaPassword = !editando || form.password;
    if (cambiaPassword) {
      if (!passwordValida(form.password)) {
        setFormError('La contraseña debe tener al menos 8 caracteres, con mayúscula, minúscula y número.');
        return;
      }
      if (form.password !== form.passwordConfirm) {
        setFormError('Las contraseñas no coinciden.');
        return;
      }
    }

    const data = { nombre, correo, rol: form.rol };
    if (cambiaPassword) data.password = form.password;

    const msg = editando ? 'Usuario actualizado correctamente.' : 'Usuario registrado correctamente.';
    setGuardando(true);
    try {
      if (editando) await usuarioService.actualizarUsuario(editando.id, data);
      else await tallerService.crearUsuarioEnTaller(id, data);
      nuevoUsuario();
      setSuccessMsg(msg);
      await cargar();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const onConfirmarDesactivar = async () => {
    if (!confirmar) return;
    setProcesando(true);
    try {
      await usuarioService.desactivarUsuario(confirmar.id);
      if (editando && editando.id === confirmar.id) nuevoUsuario();
      setConfirmar(null);
      await cargar();
    } catch (err) {
      setError(err.message);
      setConfirmar(null);
    } finally {
      setProcesando(false);
    }
  };

  const onReactivar = async (u) => {
    setError(null);
    try {
      await usuarioService.reactivarUsuario(u.id);
      await cargar();
    } catch (err) {
      setError(err.message);
    }
  };

  const campos = (
    <>
      <Field label="NOMBRE" htmlFor="tu-nombre" style={{ marginTop: 14 }}>
        <input
          id="tu-nombre"
          value={form.nombre}
          onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
          autoComplete="name"
          required
        />
      </Field>
      <Field label="CORREO" htmlFor="tu-correo" style={{ marginTop: 13 }}>
        <input
          id="tu-correo"
          type="email"
          inputMode="email"
          autoComplete="off"
          value={form.correo}
          onChange={(e) => setForm((f) => ({ ...f, correo: e.target.value }))}
          required
        />
      </Field>
      <Field label="ROL" htmlFor="tu-rol" style={{ marginTop: 13 }}>
        <select id="tu-rol" value={form.rol} onChange={(e) => setForm((f) => ({ ...f, rol: e.target.value }))}>
          {ROLES_ASIGNABLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </Field>
      <Field
        label={editando ? 'NUEVA CONTRASEÑA (OPCIONAL)' : 'CONTRASEÑA'}
        htmlFor="tu-pass"
        style={{ marginTop: 13 }}
        hint={
          editando
            ? 'Déjala vacía para no cambiarla.'
            : 'Mínimo 8 caracteres, con mayúscula, minúscula y número.'
        }
      >
        <input
          id="tu-pass"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
          placeholder={editando ? 'Dejar vacío para no cambiarla' : '••••••••'}
        />
      </Field>
      {(!editando || form.password) && (
        <Field label="CONFIRMAR CONTRASEÑA" htmlFor="tu-pass2" style={{ marginTop: 13 }}>
          <input
            id="tu-pass2"
            type="password"
            autoComplete="new-password"
            value={form.passwordConfirm}
            onChange={(e) => setForm((f) => ({ ...f, passwordConfirm: e.target.value }))}
            placeholder="••••••••"
          />
        </Field>
      )}
    </>
  );

  return (
    <div className="talleres-page">
      <div className="talleres-volver">
        <Button variant="outline" size="sm" onClick={() => navigate('/talleres')}>
          ← VOLVER A TALLERES
        </Button>
      </div>

      {error && <Alert type="error">{error}</Alert>}

      <div className="usuarios-grid">
        <Card>
          <CardHeader
            title={taller ? `Usuarios de ${taller.nombre}` : 'Usuarios del taller'}
            actions={
              <div className="usuarios-header-actions">
                <label className="usuarios-toggle-inactivos">
                  <input
                    type="checkbox"
                    checked={mostrarInactivos}
                    onChange={(e) => setMostrarInactivos(e.target.checked)}
                  />
                  MOSTRAR INACTIVOS
                </label>
                <Mono color="var(--sub)">{visibles.length} CUENTAS</Mono>
              </div>
            }
          />

          {cargando ? (
            <div style={{ padding: '4px 16px' }}>
              <Spinner />
            </div>
          ) : visibles.length === 0 ? (
            <EmptyState
              enTarjeta
              icon="persona"
              titulo="Aún no hay usuarios"
              texto="Crea las cuentas del equipo de este taller para que puedan entrar al sistema con su rol."
              accion={{ label: 'CREAR EL PRIMERO →', onClick: () => document.getElementById('tu-nombre')?.focus() }}
            />
          ) : (
            <div className="usuarios-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Correo</th>
                    <th>Rol</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((u) => (
                    <tr key={u.id} className={!u.activo ? 'usuarios-fila-inactiva' : ''}>
                      <td style={{ fontWeight: 600, fontSize: 13.5 }}>{u.nombre}</td>
                      <td style={{ color: 'var(--sub)', fontSize: 12.5 }}>{u.correo}</td>
                      <td>
                        <Tag>{u.rol}</Tag>
                      </td>
                      <td>
                        <Tag color={u.activo ? 'var(--green)' : 'var(--line)'}>
                          {u.activo ? 'ACTIVO' : 'INACTIVO'}
                        </Tag>
                      </td>
                      <td>
                        <div className="usuarios-acciones">
                          <button
                            type="button"
                            className="usuarios-icon-btn"
                            aria-label={`Editar ${u.nombre}`}
                            onClick={() => onEditar(u)}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                              <path d="M12 20h9" />
                              <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                            </svg>
                          </button>
                          {u.activo ? (
                            <Button size="sm" variant="danger" onClick={() => setConfirmar(u)}>
                              DESACTIVAR
                            </Button>
                          ) : (
                            <Button size="sm" variant="outline" onClick={() => onReactivar(u)}>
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
            <span className="grc-panel-title">{editando ? 'Editar usuario' : 'Registrar usuario'}</span>
            {editando && (
              <button type="button" className="usuarios-nuevo-btn" onClick={nuevoUsuario}>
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
            {campos}
            <Button type="submit" block disabled={guardando} style={{ marginTop: 16 }}>
              {guardando ? 'GUARDANDO…' : editando ? 'GUARDAR CAMBIOS' : 'REGISTRAR USUARIO'}
            </Button>
          </form>
        </Card>
      </div>

      <ConfirmDialog
        open={!!confirmar}
        title="Desactivar usuario"
        message="El usuario no podrá iniciar sesión mientras esté inactivo. Puedes reactivarlo cuando quieras desde esta misma pantalla."
        confirmLabel="DESACTIVAR"
        danger
        busy={procesando}
        onConfirm={onConfirmarDesactivar}
        onCancel={() => setConfirmar(null)}
      />
    </div>
  );
}
