import React, { useEffect, useState } from 'react';
import { Field, Alert, Button } from './ui';
import { BottomSheet, Switch } from './mobile';
import AdjuntarFotos from './AdjuntarFotos';
import useFotosAdjuntas from '../hooks/useFotosAdjuntas';
import { useEsMovil } from '../hooks/useMediaQuery';
import * as ordenService from '../services/ordenService';
import * as tecnicoService from '../services/tecnicoService';
import { etapaRequiereTecnico, ETAPA_BANCADA_ID, ESPECIALIDAD_LABEL, NOTA_MAX } from '../utils/constants';
import '../styles/StageChangeModal.css';

// Hoja/modal compartido de cambio de etapa (Backlog y Ficha lo montan condicionalmente).
// Móvil: hoja inferior con técnicos en radios de 56 px, fotos con cámara/galería y switch de WhatsApp.
// Escritorio: modal centrado con select y checkbox (BottomSheet se ve como modal por encima de 900 px).
export default function StageChangeModal({ orden, etapaDestino, onClose, onSaved }) {
  const esMovil = useEsMovil();
  const requiereTecnico = etapaRequiereTecnico(etapaDestino.id);
  const esBancada = etapaDestino.id === ETAPA_BANCADA_ID;

  const [tecnicos, setTecnicos] = useState([]);
  const [cargandoTecnicos, setCargandoTecnicos] = useState(requiereTecnico);
  const [errorTecnicos, setErrorTecnicos] = useState('');
  const [intentoTecnicos, setIntentoTecnicos] = useState(0);
  const [idTecnico, setIdTecnico] = useState('');
  const [nota, setNota] = useState('');
  const adjuntos = useFotosAdjuntas();
  const [notificar, setNotificar] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!requiereTecnico) return undefined;
    let activo = true;
    setCargandoTecnicos(true);
    setErrorTecnicos('');
    tecnicoService
      .getTecnicosPorEspecialidad(etapaDestino.especialidad)
      .then((lista) => {
        if (activo) setTecnicos(lista);
      })
      .catch((e) => {
        if (activo) setErrorTecnicos(e.message || 'No se pudieron cargar los técnicos');
      })
      .finally(() => {
        if (activo) setCargandoTecnicos(false);
      });
    return () => {
      activo = false;
    };
  }, [requiereTecnico, etapaDestino.especialidad, intentoTecnicos]);

  const fotosSinNota = adjuntos.fotos.length > 0 && !nota.trim();
  const puedeGuardar = !guardando && !adjuntos.procesando && (!requiereTecnico || !!idTecnico) && !fotosSinNota;

  const guardar = async () => {
    if (!puedeGuardar) return;
    setGuardando(true);
    setError('');
    try {
      const res = await ordenService.cambiarEtapa({
        idOrden: orden.id,
        idEtapa: etapaDestino.id,
        idTecnico: requiereTecnico ? Number(idTecnico) : null,
        nota: nota.trim(),
        notificar,
        archivos: adjuntos.archivos,
      });
      onSaved(res);
    } catch (e) {
      setError(e.message || 'No se pudo cambiar la etapa');
      setGuardando(false);
    }
  };

  const especialidadTexto = etapaDestino.especialidad
    ? (ESPECIALIDAD_LABEL[etapaDestino.especialidad] || etapaDestino.especialidad).toUpperCase()
    : '';

  const hintTecnicos = cargandoTecnicos
    ? 'Cargando técnicos…'
    : errorTecnicos
    ? ''
    : tecnicos.length
    ? `Filtrado por especialidad · ${tecnicos.length} disponible${tecnicos.length === 1 ? '' : 's'}`
    : 'No hay técnicos activos con esta especialidad.';

  const errorCargaTecnicos = errorTecnicos && (
    <div className="stagechange-error-tecnicos" role="alert">
      <span>{errorTecnicos}</span>
      <Button variant="outline" size="sm" onClick={() => setIntentoTecnicos((n) => n + 1)} disabled={cargandoTecnicos}>
        REINTENTAR
      </Button>
    </div>
  );

  const footer = (
    <>
      <Button variant="outline" onClick={onClose} disabled={guardando}>
        CANCELAR
      </Button>
      <Button variant="primary" onClick={guardar} disabled={!puedeGuardar}>
        {guardando ? 'GUARDANDO…' : 'GUARDAR CAMBIO'}
      </Button>
    </>
  );

  return (
    <BottomSheet
      open
      onClose={guardando ? undefined : onClose}
      title={`${orden.placa} → ${etapaDestino.nombre}`}
      subtitle={`Desde ${orden.etapaActual || 'Asignado'} · el cambio queda en el historial de la orden.`}
      labelledBy="stagechange-title"
      width={430}
      footer={footer}
    >
      <div className="stagechange-body">
        {requiereTecnico &&
          (esMovil ? (
            <fieldset className="stagechange-tecnicos" disabled={guardando}>
              <legend className="stagechange-legend">Técnico responsable · obligatorio</legend>
              {cargandoTecnicos && <div className="stagechange-hint">Cargando técnicos…</div>}
              {errorCargaTecnicos}
              {!cargandoTecnicos && !errorTecnicos && !tecnicos.length && (
                <div className="stagechange-hint">No hay técnicos activos con esta especialidad.</div>
              )}
              {!cargandoTecnicos && tecnicos.length > 0 && (
                <div className="stagechange-radios">
                  {tecnicos.map((t) => {
                    const id = `stagechange-tec-${t.id}`;
                    const sel = String(t.id) === idTecnico;
                    const sub = [t.enCurso != null ? `${t.enCurso} EN CURSO` : '', especialidadTexto].filter(Boolean).join(' · ');
                    return (
                      <label key={t.id} htmlFor={id} className={`stagechange-radio${sel ? ' is-sel' : ''}`}>
                        <input
                          id={id}
                          type="radio"
                          name="stagechange-tecnico"
                          value={t.id}
                          checked={sel}
                          onChange={() => setIdTecnico(String(t.id))}
                        />
                        <span className="stagechange-radio-marca" aria-hidden="true" />
                        <span className="stagechange-radio-textos">
                          <span className="stagechange-radio-nombre">{t.nombre}</span>
                          {sub && <span className="stagechange-radio-sub">{sub}</span>}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </fieldset>
          ) : (
            <Field label="Técnico responsable · obligatorio" htmlFor="stagechange-tecnico">
              <select
                id="stagechange-tecnico"
                value={idTecnico}
                onChange={(e) => setIdTecnico(e.target.value)}
                disabled={cargandoTecnicos}
              >
                <option value="">Seleccionar técnico…</option>
                {tecnicos.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre}
                    {t.enCurso != null ? ` · ${t.enCurso} en curso` : ''}
                  </option>
                ))}
              </select>
              {errorCargaTecnicos}
              {hintTecnicos && <div className="stagechange-hint">{hintTecnicos}</div>}
            </Field>
          ))}

        {esBancada && <div className="stagechange-aviso">Bancada no requiere técnico.</div>}

        <Field label="Nota · opcional" htmlFor="stagechange-nota" style={{ marginTop: 14 }}>
          <textarea
            id="stagechange-nota"
            rows={3}
            maxLength={NOTA_MAX}
            placeholder="Novedad del cambio de etapa"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
          />
        </Field>

        <AdjuntarFotos adjuntos={adjuntos} disabled={guardando} sinNota={!nota.trim()} />

        {esMovil ? (
          <div className="stagechange-switch">
            <Switch
              id="stagechange-notificar"
              checked={notificar}
              onChange={setNotificar}
              disabled={guardando}
              label="Notificar al cliente por WhatsApp"
            />
          </div>
        ) : (
          <label className="stagechange-check" htmlFor="stagechange-notificar">
            <input
              id="stagechange-notificar"
              type="checkbox"
              checked={notificar}
              onChange={(e) => setNotificar(e.target.checked)}
            />
            <span>Notificar al cliente por WhatsApp</span>
          </label>
        )}
        <div className="stagechange-hint">
          {nota.trim() && notificar
            ? 'Se enviará un solo mensaje de WhatsApp combinando la nota y el cambio de etapa.'
            : `Si hay nota y está ${esMovil ? 'activado' : 'marcado'} se envía un solo mensaje combinado.`}
        </div>

        <Alert type="error" style={{ marginTop: 14 }}>
          {error}
        </Alert>
      </div>
    </BottomSheet>
  );
}
