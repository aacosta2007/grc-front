import React, { useCallback, useEffect, useMemo, useState } from 'react';
import FechaCalendario from '../agenda/FechaCalendario';
import useCalendarioAgenda from '../../hooks/useCalendarioAgenda';
import { Alert, Button, Card, CardHeader, ConfirmDialog, Empty, Field, Spinner } from '../ui';
import { useToast } from '../mobile';
import * as agendaService from '../../services/agendaService';
import { fechaHumana } from '../../utils/agenda';

const MOTIVO_MAX = 200;
// Para elegir un día a cerrar solo importan pasadas, domingos, festivos y días ya cerrados
const HORARIO_ABIERTO = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'].map((dia) => ({ dia, abierto: true, horaApertura: '00:00', horaCierre: '23:59' }));

// Días en que el taller no atiende (se agregan y eliminan). Un 409 (citas programadas ese día) se muestra tal cual.
export default function DiasCerrados() {
  const toast = useToast();
  const { calendario: base, asegurarAnio } = useCalendarioAgenda();
  const [lista, setLista] = useState(null);
  const [error, setError] = useState('');
  const [fecha, setFecha] = useState('');
  const [motivo, setMotivo] = useState('');
  const [errorAlta, setErrorAlta] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [aEliminar, setAEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);

  const calendario = useMemo(() => ({ horario: HORARIO_ABIERTO, festivos: base.festivos, diasCerrados: lista || [] }), [base.festivos, lista]);

  const cargar = useCallback(async () => {
    try {
      setLista(await agendaService.getDiasCerrados());
      setError('');
    } catch (e) {
      setError(e.message || 'No se pudieron cargar los días cerrados.');
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const agregar = async (e) => {
    e.preventDefault();
    if (!fecha || !motivo.trim() || guardando) return;
    setGuardando(true);
    setErrorAlta('');
    try {
      await agendaService.crearDiaCerrado({ fecha, motivo });
      setFecha('');
      setMotivo('');
      toast.mostrar('Día cerrado agregado.', { tipo: 'exito' });
      await cargar();
    } catch (err) {
      setErrorAlta(err.message || 'No se pudo agregar el día cerrado.');
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async () => {
    setEliminando(true);
    try {
      await agendaService.eliminarDiaCerrado(aEliminar.idDiaCerrado);
      setAEliminar(null);
      toast.mostrar('Día cerrado eliminado.', { tipo: 'exito' });
      await cargar();
    } catch (err) {
      setError(err.message || 'No se pudo eliminar el día cerrado.');
      setAEliminar(null);
    } finally {
      setEliminando(false);
    }
  };

  return (
    <Card>
      <CardHeader title="Días cerrados" />
      <div className="config-cuerpo">
        <p className="config-texto">Días en que el taller no atiende, desde hoy en adelante. No se pueden agendar citas en ellos.</p>
        <form className="config-form-alta" onSubmit={agregar}>
          <Field label="FECHA" htmlFor="cerrado-fecha">
            <FechaCalendario id="cerrado-fecha" value={fecha} onChange={setFecha} calendario={calendario} asegurarAnio={asegurarAnio} />
          </Field>
          <Field label="MOTIVO" htmlFor="cerrado-motivo">
            <input id="cerrado-motivo" maxLength={MOTIVO_MAX} placeholder="Ej.: cierre de fin de año" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </Field>
          <Button type="submit" disabled={!fecha || !motivo.trim() || guardando}>{guardando ? 'AGREGANDO…' : 'AGREGAR DÍA CERRADO'}</Button>
        </form>
        {errorAlta && <Alert type="error" style={{ marginTop: 12 }}>{errorAlta}</Alert>}
        {error && <Alert type="error" style={{ marginTop: 12 }}>{error}</Alert>}
        {!lista && !error && <Spinner />}
        {lista && lista.length === 0 && <Empty>No hay días cerrados próximos.</Empty>}
        {lista && lista.length > 0 && (
          <ul className="config-lista" aria-label="Días cerrados">
            {lista.map((d) => (
              <li key={d.idDiaCerrado} className="config-cerrado">
                <div className="config-cerrado-textos">
                  <span className="config-cerrado-fecha">{fechaHumana(d.fecha)}</span>
                  <span className="config-cerrado-motivo">{d.motivo}</span>
                </div>
                <Button variant="danger" size="sm" onClick={() => setAEliminar(d)} aria-label={`Eliminar el día cerrado ${fechaHumana(d.fecha)}`}>ELIMINAR</Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ConfirmDialog
        open={!!aEliminar}
        title="Eliminar día cerrado"
        message={aEliminar ? `${fechaHumana(aEliminar.fecha)} volverá a estar disponible para agendar citas.` : ''}
        confirmLabel="ELIMINAR"
        danger
        busy={eliminando}
        onConfirm={eliminar}
        onCancel={() => setAEliminar(null)}
      />
    </Card>
  );
}
