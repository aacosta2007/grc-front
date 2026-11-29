import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import * as tallerService from '../services/tallerService';
import { Alert, Button, Card, CardHeader, Field, Spinner } from '../components/ui';
import '../styles/Talleres.css';

const VACIO = { nombre: '', rif: '', correo: '', telefono: '' };

// Alta y edición de un taller (solo superadmin). La ruta /talleres/nuevo no trae :id.
export default function TallerFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editando = Boolean(id);

  const [form, setForm] = useState(VACIO);
  const [cargando, setCargando] = useState(editando);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!editando) return undefined;
    let vigente = true;
    setCargando(true);
    tallerService
      .getTaller(id)
      .then((t) => {
        if (vigente) {
          setForm({ nombre: t.nombre || '', rif: t.rif || '', correo: t.correo || '', telefono: t.telefono || '' });
        }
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
  }, [id, editando]);

  const set = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    if (guardando) return;
    if (!form.nombre.trim()) {
      setError('El nombre del taller es obligatorio');
      return;
    }
    setError(null);
    setGuardando(true);
    try {
      if (editando) await tallerService.actualizarTaller(id, form);
      else await tallerService.crearTaller(form);
      navigate('/talleres', { replace: true });
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  };

  return (
    <div className="talleres-page">
      <Card>
        <CardHeader title={editando ? 'EDITAR TALLER' : 'NUEVO TALLER'} />

        {cargando && <Spinner label="CARGANDO TALLER" />}

        {!cargando && (
          <form className="talleres-form" onSubmit={onSubmit} noValidate>
            <Field label="NOMBRE *" htmlFor="taller-nombre">
              <input
                id="taller-nombre"
                value={form.nombre}
                onChange={set('nombre')}
                maxLength={100}
                disabled={guardando}
                required
              />
            </Field>

            <div className="talleres-form-grid">
              <Field label="RIF" htmlFor="taller-rif">
                <input id="taller-rif" value={form.rif} onChange={set('rif')} maxLength={20} disabled={guardando} />
              </Field>
              <Field label="TELÉFONO" htmlFor="taller-telefono">
                <input
                  id="taller-telefono"
                  value={form.telefono}
                  onChange={set('telefono')}
                  maxLength={16}
                  disabled={guardando}
                />
              </Field>
            </div>

            <Field label="CORREO" htmlFor="taller-correo">
              <input
                id="taller-correo"
                type="email"
                value={form.correo}
                onChange={set('correo')}
                maxLength={100}
                disabled={guardando}
              />
            </Field>

            {error && <Alert type="error">{error}</Alert>}

            <div className="talleres-form-acciones">
              <Button variant="outline" onClick={() => navigate('/talleres')} disabled={guardando}>
                CANCELAR
              </Button>
              <Button type="submit" disabled={guardando}>
                {guardando ? 'GUARDANDO…' : editando ? 'GUARDAR CAMBIOS' : 'CREAR TALLER'}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
