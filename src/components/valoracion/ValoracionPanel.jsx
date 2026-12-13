import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, EmptyState, Spinner } from '../ui';
import { SkeletonCard } from '../mobile';
import { useEsMovil } from '../../hooks/useMediaQuery';
import { esEditable } from '../../utils/ordenes';
import * as ordenService from '../../services/ordenService';
import * as valoracionService from '../../services/valoracionService';
import HojaValoracion from './HojaValoracion';
import ValoracionPdfView from './ValoracionPdfView';

// Componente compartido del módulo Valoración: lo usan ValoracionOrdenPage (/valoracion/:idOrden)
// y la pestaña "Valoración" de la Ficha de la orden.
// Contrato: <ValoracionPanel idOrden={number} onBack={optionalFn} tarea={bool} editar={bool} />
// - Sin valoración registrada -> hoja vacía para crear.
// - Con valoración registrada -> vista tipo PDF (con acción EDITAR que abre la hoja precargada).
// - Al guardar la hoja, vuelve a la vista PDF.
// Móvil (≤900 px): la hoja es una tarea a pantalla completa (/valoracion/:idOrden, `tarea`). Fuera de ella
// (pestaña de la Ficha) crear/editar navega a esa ruta; `editar` abre la hoja directamente aunque ya exista.
export default function ValoracionPanel({ idOrden, onBack, tarea = false, editar = false }) {
  const navigate = useNavigate();
  const esMovil = useEsMovil();
  const [orden, setOrden] = useState(null);
  const [valoracion, setValoracion] = useState(null);
  const [modo, setModo] = useState('hoja'); // 'hoja' | 'pdf'
  const [creando, setCreando] = useState(false); // escritorio: la hoja nueva se abre tras pulsar CREAR HOJA
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const [o, v] = await Promise.all([ordenService.getOrden(idOrden), valoracionService.getValoracion(idOrden)]);
      setOrden(o);
      setValoracion(v);
      setModo(v && !editar ? 'pdf' : 'hoja');
    } catch (e) {
      setError(e.message || 'No se pudo cargar la valoración de la orden.');
    } finally {
      setCargando(false);
    }
  }, [idOrden, editar]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // En móvil, fuera de la tarea, la hoja se abre en su propia pantalla
  const enLinea = esMovil && !tarea;
  const abrirTarea = (conEditar) => navigate(`/valoracion/${idOrden}${conEditar ? '?editar=1' : ''}`);

  if (cargando) return esMovil ? <SkeletonCard lineas={4} label="Cargando valoración…" /> : <Spinner label="CARGANDO VALORACIÓN" />;
  if (error) return <Alert type="error">{error}</Alert>;
  if (!orden) return <Alert type="error">No se encontró la orden solicitada.</Alert>;

  // Orden cerrada o cancelada: la valoración solo se consulta (el backend responde 409 al guardar)
  const editable = esEditable(orden);
  if (!editable && !valoracion) {
    return (
      <EmptyState
        icon="hoja"
        titulo="Sin hoja de valoración"
        texto="Esta orden no tiene piezas valoradas y ya no admite cambios porque está cerrada o cancelada."
      />
    );
  }

  if (modo === 'hoja' && editable) {
    if (enLinea && !valoracion) {
      return (
        <div className="val-sin-hoja">
          <div className="val-sin-hoja-titulo">Sin hoja de valoración</div>
          <p className="val-sin-hoja-texto">Esta orden todavía no tiene piezas valoradas.</p>
          <Button block className="val-sin-hoja-btn" onClick={() => abrirTarea(false)}>
            CREAR HOJA
          </Button>
        </div>
      );
    }
    // Escritorio, pestaña de la Ficha: estado vacío antes de abrir la hoja nueva
    if (!esMovil && !tarea && !valoracion && !creando) {
      return (
        <EmptyState
          icon="hoja"
          titulo="Sin hoja de valoración"
          texto="Esta orden todavía no tiene piezas valoradas. Crea la hoja para registrar piezas, fotos y el diagnóstico del daño."
          accion={{ label: '+ CREAR HOJA', onClick: () => setCreando(true) }}
        />
      );
    }
    return (
      <HojaValoracion
        orden={orden}
        valoracion={valoracion}
        onSaved={(v) => {
          setValoracion(v);
          setModo('pdf');
        }}
        onCancel={valoracion ? () => setModo('pdf') : tarea ? onBack : () => setCreando(false)}
      />
    );
  }

  return (
    <ValoracionPdfView
      orden={orden}
      valoracion={valoracion}
      onBack={onBack}
      onEditar={editable ? (enLinea ? () => abrirTarea(true) : () => setModo('hoja')) : undefined}
      onActualizado={setValoracion}
    />
  );
}
