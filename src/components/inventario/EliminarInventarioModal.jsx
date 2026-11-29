import React, { useState } from 'react';
import { Modal, Field, Alert, Button } from '../ui';
import { BottomSheet } from '../mobile';
import { useEsMovil } from '../../hooks/useMediaQuery';
import * as inventarioService from '../../services/inventarioService';
import { INV_MOTIVO_MAX } from '../../utils/constants';
import '../../styles/StageChangeModal.css';

// Eliminar el acta (solo ADMIN/GERENTE, orden abierta). El motivo es obligatorio: el backend
// deja una observación con él y borra las fotos y las firmas del acta.
export default function EliminarInventarioModal({ orden, onClose, onEliminado }) {
  const esMovil = useEsMovil();
  const [motivo, setMotivo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const puede = !guardando && !!motivo.trim();

  const eliminar = async () => {
    if (!puede) return;
    setGuardando(true);
    setError('');
    try {
      await inventarioService.eliminarInventario(orden.id, motivo.trim());
      onEliminado();
    } catch (e) {
      setError(e.status === 403 ? 'No tienes permiso para eliminar el inventario.' : e.message || 'No se pudo eliminar el inventario.');
      setGuardando(false);
    }
  };

  const titulo = `${orden.placa} · Eliminar inventario`;
  const subtitulo = 'Se borran el acta, sus fotos y sus firmas. No se puede deshacer.';
  const cuerpo = (
    <div className="stagechange-body">
      <Field label="Motivo · obligatorio" htmlFor="inv-eliminar-motivo" hint="Queda en una observación de la orden.">
        <textarea
          id="inv-eliminar-motivo"
          rows={3}
          maxLength={INV_MOTIVO_MAX}
          placeholder="Ej. El kilometraje quedó mal escrito"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          disabled={guardando}
        />
      </Field>
      <Alert type="error" style={{ marginTop: 14 }}>
        {error}
      </Alert>
    </div>
  );
  const cancelar = (
    <Button variant="outline" onClick={onClose} disabled={guardando}>
      CANCELAR
    </Button>
  );
  const confirmar = (
    <Button variant="danger" onClick={eliminar} disabled={!puede}>
      {guardando ? 'ELIMINANDO…' : 'ELIMINAR INVENTARIO'}
    </Button>
  );

  if (esMovil) {
    return (
      <BottomSheet
        open
        onClose={guardando ? undefined : onClose}
        title={titulo}
        subtitle={subtitulo}
        labelledBy="inv-eliminar-title"
        width={430}
        footer={
          <>
            {cancelar}
            {confirmar}
          </>
        }
      >
        {cuerpo}
      </BottomSheet>
    );
  }

  return (
    <Modal open onClose={guardando ? undefined : onClose} title={titulo} subtitle={subtitulo} labelledBy="inv-eliminar-title" width={430}>
      {cuerpo}
      <div className="stagechange-actions">
        {cancelar}
        {confirmar}
      </div>
    </Modal>
  );
}
