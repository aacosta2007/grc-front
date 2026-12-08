import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import * as usuarioService from '../services/usuarioService';
import { Alert, Button, Card, CardHeader, ConfirmDialog, Empty, EmptyState, Field, Mono, Spinner, Tag } from '../components/ui';
import { BottomSheet, SkeletonCard, Switch, useToast } from '../components/mobile';
import { useEsMovil } from '../hooks/useMediaQuery';
import { ROLES_ASIGNABLES } from '../utils/constants';
import { puedeGestionarUsuarios } from '../utils/permissions';
import '../styles/Usuarios.css';

const FORM_VACIO = { nombre: '', correo: '', rol: ROLES_ASIGNABLES[0], password: '', passwordConfirm: '' };

// Regla del backend (UsuarioRequestDto): mínimo 8, una mayúscula, una minúscula y un número.
const passwordValida = (value) => /^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z]).{8,}$/.test(value || '');

export default function UsuariosPage() {
  const { usuario: usuarioActual, rol } = useAuth();
  // La ruta ya exige ADMIN/GERENTE; en móvil las acciones se condicionan además al permiso.
  const puedeGestionar = puedeGestionarUsuarios(rol);
  const esMovil = useEsMovil();
  const toast = useToast();

  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [mostrarInactivos, setMostrarInactivos] = useState(false);

  const [editando, setEditando] = useState(null); // usuario | null
  const [form, setForm] = useState(FORM_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [formError, setFormError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [hojaAbierta, setHojaAbierta] = useState(false); // solo móvil: formulario en BottomSheet

  const [confirmar, setConfirmar] = useState(null); // usuario a desactivar | null
  const [procesando, setProcesando] = useState(false);

  const cargar = async () => {
    setCargando(true);
    setError(null);
    try {
      const data = await usuarioService.getUsuarios({ incluirInactivos: mostrarInactivos });
      setUsuarios(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mostrarInactivos]);

  // En móvil las confirmaciones van en toast; en escritorio, en el Alert del formulario.
  const avisarExito = (msg) => {
    if (esMovil) toast.mostrar(msg, { tipo: 'exito' });
    else setSuccessMsg(msg);
  };

  const nuevoUsuario = () => {
    setEditando(null);
    setForm(FORM_VACIO);
    setFormError(null);
    setSuccessMsg(null);
  };

  const abrirNuevo = () => {
    nuevoUsuario();
    setHojaAbierta(true);
  };

  const cerrarHoja = () => {
    setHojaAbierta(false);
    nuevoUsuario();
  };

  const onEditar = (u) => {
    setEditando(u);
    setForm({ nombre: u.nombre, correo: u.correo, rol: u.rol, password: '', passwordConfirm: '' });
    setFormError(null);
    setSuccessMsg(null);
    setHojaAbierta(true);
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

    setGuardando(true);
    try {
      let msg;
      if (editando) {
        await usuarioService.actualizarUsuario(editando.id, data);
        msg = 'Usuario actualizado correctamente.';
      } else {
        await usuarioService.crearUsuario(data);
        msg = 'Usuario registrado correctamente.';
      }
      // Mismo orden que antes: en escritorio nuevoUsuario() limpia successMsg (comportamiento previo intacto)
      avisarExito(msg);
      nuevoUsuario();
      setHojaAbierta(false);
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
      if (editando && editando.id === confirmar.id) {
        nuevoUsuario();
        setHojaAbierta(false);
      }
      if (esMovil) toast.mostrar(`${confirmar.nombre} desactivado.`, { tipo: 'exito' });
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
      if (esMovil) toast.mostrar(`${u.nombre} reactivado.`, { tipo: 'exito' });
      await cargar();
    } catch (err) {
      setError(err.message);
    }
  };

  // Campos del formulario: los mismos en la tarjeta lateral (escritorio) y en la hoja (móvil)
  const campos = (
    <>
      <Field label="NOMBRE" htmlFor="usr-nombre" style={{ marginTop: 14 }}>
        <input
          id="usr-nombre"
          value={form.nombre}
          onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
          placeholder="Laura Beltrán"
          autoComplete="name"
          required
        />
      </Field>
      <Field label="CORREO" htmlFor="usr-correo" style={{ marginTop: 13 }}>
        <input
          id="usr-correo"
          type="email"
          inputMode="email"
          autoComplete="off"
          value={form.correo}
          onChange={(e) => setForm((f) => ({ ...f, correo: e.target.value }))}
          placeholder="laura@servimacromotor.co"
          required
        />
      </Field>
      <Field label="ROL" htmlFor="usr-rol" style={{ marginTop: 13 }}>
        <select id="usr-rol" value={form.rol} onChange={(e) => setForm((f) => ({ ...f, rol: e.target.value }))}>
          {ROLES_ASIGNABLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </Field>
      <Field
        label={editando ? 'NUEVA CONTRASEÑA (OPCIONAL)' : 'CONTRASEÑA'}
        htmlFor="usr-pass"
        style={{ marginTop: 13 }}
        hint={
          editando
            ? 'Déjala vacía para no cambiarla. La contraseña se guarda cifrada: no se puede consultar, solo reasignar.'
            : 'Mínimo 8 caracteres, con mayúscula, minúscula y número.'
        }
      >
        <input
          id="usr-pass"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
          placeholder={editando ? 'Dejar vacío para no cambiarla' : '••••••••'}
        />
      </Field>
      {(!editando || form.password) && (
        <Field label="CONFIRMAR CONTRASEÑA" htmlFor="usr-pass2" style={{ marginTop: 13 }}>
          <input
            id="usr-pass2"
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

  const dialogoDesactivar = (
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
  );

  // ───────── Móvil: tarjetas + formulario en hoja inferior ─────────
  if (esMovil) {
    return (
      <div className="usuarios-movil">
        <div className="usuarios-movil-cabecera">
          <Mono color="var(--sub)">{usuarios.length} CUENTAS</Mono>
          {puedeGestionar && (
            <Button className="usuarios-movil-nuevo" onClick={abrirNuevo}>
              NUEVO USUARIO
            </Button>
          )}
        </div>
        <div className="usuarios-movil-switch">
          <Switch
            id="usr-inactivos"
            checked={mostrarInactivos}
            onChange={setMostrarInactivos}
            label="Mostrar inactivos"
            descripcion="Incluye las cuentas desactivadas en la lista."
          />
        </div>

        {error && (
          <div style={{ marginTop: 12 }}>
            <Alert type="error">{error}</Alert>
          </div>
        )}

        {cargando ? (
          <div className="usuarios-tarjetas">
            {[0, 1, 2].map((i) => (
              <SkeletonCard key={i} lineas={3} label="Cargando usuarios…" />
            ))}
          </div>
        ) : usuarios.length === 0 ? (
          <Empty>SIN USUARIOS REGISTRADOS</Empty>
        ) : (
          <ul className="usuarios-tarjetas" aria-label="Usuarios del sistema">
            {usuarios.map((u) => {
              const esUno = usuarioActual && u.id === usuarioActual.id;
              const notaId = `usr-propia-${u.id}`;
              return (
                <li
                  key={u.id}
                  className={`usuarios-tarjeta ${u.activo ? 'usuarios-tarjeta--activo' : 'usuarios-tarjeta--inactivo'}`}
                >
                  <div className="usuarios-tarjeta-cuerpo">
                    <div className="usuarios-tarjeta-top">
                      <span className="usuarios-tarjeta-nombre">{u.nombre}</span>
                      <Tag color={u.activo ? 'var(--green)' : 'var(--muted)'}>{u.activo ? 'ACTIVO' : 'INACTIVO'}</Tag>
                    </div>
                    <div className="usuarios-tarjeta-correo">{u.correo}</div>
                    <div className="usuarios-tarjeta-meta">
                      <span className="grc-mono usuarios-tarjeta-rol">{u.rol}</span>
                      {esUno && (
                        <span id={notaId} className="grc-mono usuarios-tarjeta-propia">
                          TU CUENTA · NO SE PUEDE DESACTIVAR
                        </span>
                      )}
                    </div>
                  </div>
                  {puedeGestionar && (
                    <div className="usuarios-tarjeta-acciones">
                      <button
                        type="button"
                        className="usuarios-tarjeta-btn"
                        aria-label={`Editar ${u.nombre}`}
                        onClick={() => onEditar(u)}
                      >
                        EDITAR
                      </button>
                      {u.activo ? (
                        <button
                          type="button"
                          className="usuarios-tarjeta-btn usuarios-tarjeta-btn--peligro"
                          aria-label={`Desactivar ${u.nombre}`}
                          aria-describedby={esUno ? notaId : undefined}
                          disabled={esUno}
                          onClick={() => setConfirmar(u)}
                        >
                          DESACTIVAR
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="usuarios-tarjeta-btn"
                          aria-label={`Reactivar ${u.nombre}`}
                          onClick={() => onReactivar(u)}
                        >
                          REACTIVAR
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {puedeGestionar && (
          <BottomSheet
            open={hojaAbierta}
            onClose={guardando ? undefined : cerrarHoja}
            title={editando ? 'Editar usuario' : 'Registrar usuario'}
            subtitle={editando ? editando.correo : undefined}
            footer={
              <>
                <Button variant="outline" onClick={cerrarHoja} disabled={guardando}>
                  CANCELAR
                </Button>
                <Button type="submit" form="usr-form" disabled={guardando}>
                  {guardando ? 'GUARDANDO…' : editando ? 'GUARDAR CAMBIOS' : 'REGISTRAR'}
                </Button>
              </>
            }
          >
            {formError && <Alert type="error">{formError}</Alert>}
            <form id="usr-form" onSubmit={onSubmit}>
              {campos}
            </form>
          </BottomSheet>
        )}

        {dialogoDesactivar}
      </div>
    );
  }

  // ───────── Escritorio (sin cambios) ─────────
  return (
    <div className="usuarios-grid">
      <Card className="usuarios-lista">
        <CardHeader
          title="Usuarios del sistema"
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
              <Mono color="var(--sub)">{usuarios.length} CUENTAS</Mono>
            </div>
          }
        />

        {error && (
          <div style={{ padding: '12px 16px' }}>
            <Alert type="error">{error}</Alert>
          </div>
        )}

        {cargando ? (
          <div style={{ padding: '4px 16px' }}>
            <Spinner />
          </div>
        ) : usuarios.length === 0 ? (
          <EmptyState
            enTarjeta
            icon="persona"
            titulo="Aún no hay usuarios"
            texto="Crea las cuentas del equipo para que puedan entrar al sistema con su rol."
            accion={puedeGestionar ? { label: 'CREAR EL PRIMERO →', onClick: () => document.getElementById('usr-nombre')?.focus() } : undefined}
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
                {usuarios.map((u) => {
                  const esUno = usuarioActual && u.id === usuarioActual.id;
                  return (
                    <tr key={u.id} className={!u.activo ? 'usuarios-fila-inactiva' : ''}>
                      <td style={{ fontWeight: 600, fontSize: 13.5 }}>{u.nombre}</td>
                      <td style={{ color: 'var(--sub)', fontSize: 12.5 }}>{u.correo}</td>
                      <td>
                        <Tag>{u.rol}</Tag>
                      </td>
                      <td>
                        <Tag color={u.activo ? 'var(--green)' : 'var(--line)'}>{u.activo ? 'ACTIVO' : 'INACTIVO'}</Tag>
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
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={esUno}
                              title={esUno ? 'No puedes desactivar tu propia cuenta' : undefined}
                              onClick={() => setConfirmar(u)}
                            >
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
                  );
                })}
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

      {dialogoDesactivar}
    </div>
  );
}
