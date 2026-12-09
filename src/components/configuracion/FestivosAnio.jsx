import React, { useEffect, useState } from 'react';
import { Alert, Card, CardHeader, Field, Spinner } from '../ui';
import * as agendaService from '../../services/agendaService';
import { fechaHumana, hoyISO } from '../../utils/agenda';

// Festivos de Colombia del año elegido (solo lectura).
export default function FestivosAnio() {
  const anioActual = Number(hoyISO().slice(0, 4));
  const [anio, setAnio] = useState(anioActual);
  const [lista, setLista] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    setLista(null);
    setError('');
    agendaService
      .getFestivos(anio)
      .then((l) => vigente && setLista(l))
      .catch((e) => vigente && setError(e.message || 'No se pudieron cargar los festivos.'));
    return () => {
      vigente = false;
    };
  }, [anio]);

  return (
    <Card>
      <CardHeader title="Festivos del año" />
      <div className="config-cuerpo">
        <p className="config-texto">Festivos de Colombia. No se agendan citas en ellos y no se pueden editar.</p>
        <Field label="AÑO" htmlFor="festivos-anio" style={{ maxWidth: 160 }}>
          <select id="festivos-anio" value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
            {[anioActual - 1, anioActual, anioActual + 1, anioActual + 2].map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </Field>
        {!lista && !error && <Spinner />}
        {error && <Alert type="error" style={{ marginTop: 12 }}>{error}</Alert>}
        {lista && (
          <ul className="config-lista" aria-label={`Festivos de ${anio}`}>
            {lista.map((f) => (
              <li key={f.fecha} className="config-cerrado">
                <span className="config-cerrado-fecha">{fechaHumana(f.fecha)}</span>
                <span className="config-cerrado-motivo">{f.nombre}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
