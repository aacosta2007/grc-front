import React, { useState } from 'react';
import { Modal, Field, Alert, Button } from '../ui';
import { BottomSheet, Switch } from '../mobile';
import * as ordenService from '../../services/ordenService';
import AdjuntarFotos from '../AdjuntarFotos';
import useFotosAdjuntas from '../../hooks/useFotosAdjuntas';
import { useEsMovil } from '../../hooks/useMediaQuery';
import { NOTA_MAX } from '../../utils/constants';
import '../../styles/StageChangeModal.css';

// Entrega del vehículo: registra la fecha de entrega real (una sola vez) y cierra la orden (CERRADA, columna
// "Entregado"): ya no admite cambios de etapa ni de fechas, solo observaciones de taller o de entrega.
// Escritorio: modal centrado. Móvil (≤900 px): hoja inferior con CANCELAR / REGISTRAR ENTREGA fijos al pie.
export default function EntregaModal({ orden, onClose, onSaved }) {
  const esMovil = useEsMovil();
  const [nota, setNota] = useState('');
  const adjuntos = useFotosAdjuntas();
  const [notificar, setNotificar] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const fotosSinNota = adjuntos.fotos.length > 0 && !nota.trim();

  const guardar = async () => {
    if (guardando || fotosSinNota || adjuntos.procesando) return;
    setGuardando(true);
    setError('');
    try {
      const res = await ordenService.entregarOrden({
        idOrden: orden.id,
        nota: nota.trim(),
        notificar,
        archivos: adjuntos.archivos,
      });
      onSaved(res);
    } catch (e) {
      setError(e.message || 'No se pudo registrar la entrega');
      setGuardando(false);
    }
  };

  const titulo = `Entregar y cerrar · ${orden.placa}`;
  const subtitulo = `Desde ${orden.etapaActual || 'Asignado'} · la orden queda CERRADA (entregada) y ya no podrá editarse.`;
  const campoNota = (
    <Field label="Nota de entrega · opcional" htmlFor="entrega-nota">
      <textarea
        id="entrega-nota"
        rows={3}
        maxLength={NOTA_MAX}
        placeholder="Novedad de la entrega"
        value={nota}
        onChange={(e) => setNota(e.target.value)}
      />
    </Field>
  );

  if (esMovil) {
    return (
      <BottomSheet
        open
        onClose={guardando ? undefined : onClose}
        title={titulo}
        subtitle={subtitulo}
        labelledBy="entrega-title"
        width={430}
        footer={
          <>
            <Button variant="outline" onClick={onClose} disabled={guardando}>
              CANCELAR
            </Button>
            <Button variant="primary" onClick={guardar} disabled={guardando || fotosSinNota || adjuntos.procesando}>
              {guardando ? 'GUARDANDO…' : 'ENTREGAR Y CERRAR'}
            </Button>
          </>
        }
      >
        <div className="stagechange-body">
          {campoNota}
          <div className="ficha-contador grc-mono grc-muted">
            {nota.length}/{NOTA_MAX}
          </div>
          <AdjuntarFotos adjuntos={adjuntos} disabled={guardando} sinNota={!nota.trim()} />
          <div className="ficha-switch-fila">
            <Switch
              id="entrega-notificar"
              checked={notificar}
              onChange={setNotificar}
              disabled={guardando}
              label="Notificar al cliente por WhatsApp"
              descripcion='La nota queda en Observaciones como "Entrega". Al confirmar, la orden queda CERRADA.'
            />
          </div>
          <Alert type="error" style={{ marginTop: 14 }}>
            {error}
          </Alert>
        </div>
      </BottomSheet>
    );
  }

  return (
    <Modal open onClose={guardando ? undefined : onClose} title={titulo} subtitle={subtitulo} labelledBy="entrega-title" width={430}>
      <div className="stagechange-body">
        {campoNota}

        <AdjuntarFotos adjuntos={adjuntos} disabled={guardando} sinNota={!nota.trim()} />

        <label className="stagechange-check" htmlFor="entrega-notificar">
          <input
            id="entrega-notificar"
            type="checkbox"
            checked={notificar}
            onChange={(e) => setNotificar(e.target.checked)}
          />
          <span>Notificar al cliente por WhatsApp</span>
        </label>
        <div className="stagechange-hint">La nota queda en Observaciones como "Entrega". Al confirmar, la orden queda CERRADA.</div>

        <Alert type="error" style={{ marginTop: 14 }}>
          {error}
        </Alert>

        <div className="stagechange-actions">
          <Button variant="outline" onClick={onClose} disabled={guardando}>
            CANCELAR
          </Button>
          <Button variant="primary" onClick={guardar} disabled={guardando || fotosSinNota || adjuntos.procesando}>
            {guardando ? 'GUARDANDO…' : 'ENTREGAR Y CERRAR'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
