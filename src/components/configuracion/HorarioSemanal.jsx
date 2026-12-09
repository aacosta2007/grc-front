import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, CardHeader, Spinner } from '../ui';
import { Switch, useToast } from '../mobile';
import * as agendaService from '../../services/agendaService';

const NOMBRES = { LUNES: 'Lunes', MARTES: 'Martes', MIERCOLES: 'Miércoles', JUEVES: 'Jueves', VIERNES: 'Viernes', SABADO: 'Sábado' };

// Horario semanal lunes–sábado (domingo siempre cerrado). Guarda con PUT /agenda/horario.
export default function HorarioSemanal() {
  const toast = useToast();
  const [dias, setDias] = useState(null);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [sucio, setSucio] = useState(false);

  useEffect(() => {
    let vigente = true;
    agendaService
      .getHorario()
      .then((h) => vigente && setDias(h))
      .catch((e) => vigente && setError(e.message || 'No se pudo cargar el horario.'));
    return () => {
      vigente = false;
    };
  }, []);

  const cambiar = (dia, campos) => {
    setDias((lista) => lista.map((d) => (d.dia === dia ? { ...d, ...campos } : d)));
    setSucio(true);
  };

  const errorDia = (d) => (d.abierto && (!d.horaApertura || !d.horaCierre || d.horaApertura >= d.horaCierre) ? 'La apertura debe ser anterior al cierre.' : '');
  const hayErrores = dias ? dias.some((d) => errorDia(d)) : false;

  const guardar = async () => {
    setGuardando(true);
    setError('');
    try {
      setDias(await agendaService.guardarHorario(dias));
      setSucio(false);
      toast.mostrar('Horario guardado.', { tipo: 'exito' });
    } catch (e) {
      setError(e.message || 'No se pudo guardar el horario.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Card>
      <CardHeader title="Horario semanal" />
      <div className="config-cuerpo">
        <p className="config-texto">Cambiar el horario no toca las citas ya agendadas.</p>
        {!dias && !error && <Spinner />}
        {dias && (
          <ul className="config-lista" aria-label="Horario por día">
            {dias.map((d) => (
              <li key={d.dia} className="config-horario-fila">
                <div className="config-horario-switch">
                  <Switch
                    id={`horario-${d.dia}`}
                    checked={d.abierto}
                    onChange={(v) => cambiar(d.dia, v ? { abierto: true, horaApertura: d.horaApertura || '07:00', horaCierre: d.horaCierre || '17:00' } : { abierto: false })}
                    label={NOMBRES[d.dia]}
                    descripcion={d.abierto ? 'Atiende' : 'No atiende'}
                  />
                </div>
                {d.abierto && (
                  <div className="config-horas">
                    <div>
                      <label htmlFor={`ap-${d.dia}`}>APERTURA</label>
                      <input id={`ap-${d.dia}`} type="time" value={d.horaApertura || ''} onChange={(e) => cambiar(d.dia, { horaApertura: e.target.value })} />
                    </div>
                    <div>
                      <label htmlFor={`ci-${d.dia}`}>CIERRE</label>
                      <input id={`ci-${d.dia}`} type="time" value={d.horaCierre || ''} onChange={(e) => cambiar(d.dia, { horaCierre: e.target.value })} />
                    </div>
                  </div>
                )}
                {errorDia(d) && <div role="alert" className="agenda-ayuda is-error">{errorDia(d)}</div>}
              </li>
            ))}
            <li className="config-horario-fila">
              <div className="config-domingo">
                <span className="config-domingo-nombre">Domingo</span>
                <span className="grc-mono grc-muted">CERRADO · NO SE AGENDA</span>
              </div>
            </li>
          </ul>
        )}
        {error && <Alert type="error" style={{ marginTop: 12 }}>{error}</Alert>}
        {dias && (
          <div className="config-acciones">
            <Button onClick={guardar} disabled={!sucio || hayErrores || guardando}>{guardando ? 'GUARDANDO…' : 'GUARDAR HORARIO'}</Button>
          </div>
        )}
      </div>
    </Card>
  );
}
