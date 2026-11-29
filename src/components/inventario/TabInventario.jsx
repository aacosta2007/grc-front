import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Empty, Spinner } from '../ui';
import { useToast } from '../mobile';
import InventarioForm from './InventarioForm';
import ActaInventario from './ActaInventario';
import VistaImpresion from './VistaImpresion';
import EliminarInventarioModal from './EliminarInventarioModal';
import useArchivosInventario from '../../hooks/useArchivosInventario';
import { useAuth } from '../../context/AuthContext';
import * as inventarioService from '../../services/inventarioService';
import { puedeCrearInventario, puedeEliminarInventario } from '../../utils/permissions';
import { ordenAbierta, vistaPestana } from '../../utils/inventario';
import '../../styles/Inventario.css';

// Pestaña "Inventario" de la ficha (entre Reparación y Valoración). Estados:
//   sin ingreso al taller → aviso · con ingreso y sin acta (GET 404) → formulario
//   con acta → solo lectura + imprimir (+ eliminar para ADMIN/GERENTE con la orden abierta)
//   orden entregada o no ACTIVA → solo lectura, o "Esta orden no tiene inventario"
export default function TabInventario({ orden, recargar, irATab }) {
  const { rol } = useAuth();
  const toast = useToast();
  const [acta, setActa] = useState(null);
  const [catalogo, setCatalogo] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [imprimiendo, setImprimiendo] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const archivos = useArchivosInventario(acta);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const a = await inventarioService.getInventario(orden.id);
      setActa(a);
      // El catálogo solo hace falta para llenar el formulario
      if (!a && vistaPestana(orden, null) === 'formulario') setCatalogo(await inventarioService.getCatalogo());
    } catch (e) {
      setError(e.message || 'No se pudo cargar el inventario.');
    } finally {
      setCargando(false);
    }
  }, [orden]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const cerrarImpresion = useCallback(() => setImprimiendo(false), []);

  if (cargando) return <Spinner label="CARGANDO INVENTARIO" />;
  if (error) {
    return (
      <div className="inv-tab">
        <Alert type="error">{error}</Alert>
        <Button variant="outline" onClick={cargar} style={{ marginTop: 12 }}>
          REINTENTAR
        </Button>
      </div>
    );
  }

  const vista = vistaPestana(orden, acta);
  const numero = orden.numero ?? orden.id;

  if (vista === 'cerrada-sin-acta') return <Empty>Esta orden no tiene inventario.</Empty>;

  if (vista === 'sin-ingreso') {
    return (
      <div className="inv-tab">
        <Alert type="info">
          Marca primero el ingreso al taller (pestaña Reparación). El acta de inventario se hace al ingresar a reparación.
        </Alert>
        {irATab && (
          <Button variant="outline" onClick={() => irATab('rep')} style={{ marginTop: 12 }}>
            IR A REPARACIÓN
          </Button>
        )}
      </div>
    );
  }

  if (vista === 'formulario') {
    if (!puedeCrearInventario(rol)) return <Empty>Esta orden todavía no tiene inventario.</Empty>;
    return (
      <div className="inv-tab">
        <InventarioForm
          orden={orden}
          catalogo={catalogo || []}
          onCreada={(nueva) => {
            setActa(nueva);
            setImprimiendo(true);
            toast.mostrar('Inventario guardado', { tipo: 'exito' });
          }}
        />
      </div>
    );
  }

  return (
    <div className="inv-tab">
      <ActaInventario
        orden={orden}
        acta={acta}
        archivos={archivos}
        puedeEliminar={puedeEliminarInventario(rol) && ordenAbierta(orden)}
        onImprimir={() => setImprimiendo(true)}
        onEliminar={() => setEliminando(true)}
      />
      {imprimiendo && <VistaImpresion numero={numero} acta={acta} archivos={archivos} onCerrar={cerrarImpresion} />}
      {eliminando && (
        <EliminarInventarioModal
          orden={orden}
          onClose={() => setEliminando(false)}
          onEliminado={() => {
            setEliminando(false);
            setActa(null);
            toast.mostrar('Inventario eliminado', { tipo: 'exito' });
            // Recarga la ficha: aparece la observación automática con el motivo
            recargar();
          }}
        />
      )}
    </div>
  );
}
