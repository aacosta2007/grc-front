import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Empty, EmptyState, Spinner } from '../ui';
import { useToast } from '../mobile';
import InventarioForm from './InventarioForm';
import HojaInventario from './HojaInventario';
import EliminarInventarioModal from './EliminarInventarioModal';
import HojaEscalada from '../hoja/HojaEscalada';
import VisorHoja from '../hoja/VisorHoja';
import VisorFotos from '../hoja/VisorFotos';
import MasAcciones from '../hoja/MasAcciones';
import useDescargaPdf from '../hoja/useDescargaPdf';
import useArchivosInventario from '../../hooks/useArchivosInventario';
import { useEsMovil } from '../../hooks/useMediaQuery';
import { useAuth } from '../../context/AuthContext';
import * as inventarioService from '../../services/inventarioService';
import { puedeCrearInventario, puedeEliminarInventario } from '../../utils/permissions';
import { ordenAbierta, vistaPestana } from '../../utils/inventario';
import { fmtFechaHora, fmtOrden } from '../../utils/format';
import { nombrePdf } from '../../utils/pdfHoja';
import '../../styles/Inventario.css';

// Fotos del acta: se piden al abrir el visor de fotos (nunca al entrar a la pestaña)
const cargarFotoInventario = (foto) => inventarioService.getImagenBlob(foto.id);

// Pestaña "Inventario" de la ficha (entre Reparación y Valoración). Estados:
//   sin ingreso al taller → aviso · con ingreso y sin acta (GET 404) → formulario
//   con acta → la hoja (HojaInventario escalada, igual en escritorio y celular) + DESCARGAR PDF,
//     PANTALLA COMPLETA, VER FOTOS (N) y ELIMINAR (ADMIN/GERENTE con la orden abierta)
//   orden entregada o no ACTIVA → la hoja, o "Esta orden no tiene inventario"
export default function TabInventario({ orden, recargar, irATab }) {
  const { rol } = useAuth();
  const esMovil = useEsMovil();
  const [creando, setCreando] = useState(false); // escritorio: el formulario se abre tras pulsar CREAR INVENTARIO
  const toast = useToast();
  const [acta, setActa] = useState(null);
  const [catalogo, setCatalogo] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [visorAbierto, setVisorAbierto] = useState(false);
  const [fotosAbiertas, setFotosAbiertas] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [aviso, setAviso] = useState('');
  const archivos = useArchivosInventario(acta);
  const hojaRef = useRef(null);
  const { descargar, generando } = useDescargaPdf();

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

  const cerrarVisor = useCallback(() => setVisorAbierto(false), []);
  const cerrarFotos = useCallback(() => setFotosAbiertas(false), []);

  // 409 al crear: si el acta ya existe (otra persona la guardó primero), se muestra esa
  const resolverConflicto = async () => {
    try {
      const existente = await inventarioService.getInventario(orden.id);
      if (!existente) return false;
      setActa(existente);
      setAviso('Otra persona ya registró el inventario de esta orden. Este es el acta guardada; el formulario no se envió.');
      return true;
    } catch {
      return false;
    }
  };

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

  if (vista === 'cerrada-sin-acta') {
    if (esMovil) return <Empty>Esta orden no tiene inventario.</Empty>;
    return <EmptyState icon="inventario" titulo="Sin inventario" texto="Esta orden no tiene inventario. Se cerró sin registrar el acta." />;
  }

  if (vista === 'sin-ingreso') {
    if (!esMovil) {
      return (
        <EmptyState
          icon="inventario"
          titulo="Falta el ingreso al taller"
          texto="Marca primero el ingreso al taller (pestaña Reparación). El acta de inventario se hace al ingresar a reparación."
          secundaria={irATab ? { label: 'IR A REPARACIÓN', onClick: () => irATab('rep') } : undefined}
        />
      );
    }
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
    if (!puedeCrearInventario(rol)) {
      if (esMovil) return <Empty>Esta orden todavía no tiene inventario.</Empty>;
      return (
        <EmptyState
          icon="inventario"
          titulo="Sin acta de inventario"
          texto="Esta orden todavía no tiene inventario. Lo registra un administrador o el jefe de taller."
        />
      );
    }
    if (!esMovil && !creando) {
      return (
        <EmptyState
          icon="inventario"
          titulo="Sin acta de inventario"
          texto="Esta orden todavía no tiene inventario. Regístralo al ingresar el vehículo para dejar constancia de su estado."
          accion={{ label: '+ CREAR INVENTARIO', onClick: () => setCreando(true) }}
          nota="Kilometraje · combustible · carrocería · accesorios · firmas"
        />
      );
    }
    return (
      <div className="inv-tab">
        <InventarioForm
          orden={orden}
          catalogo={catalogo || []}
          onConflicto={resolverConflicto}
          onCreada={(nueva) => {
            setActa(nueva);
            toast.mostrar('Inventario guardado', { tipo: 'exito' });
          }}
        />
      </div>
    );
  }

  const puedeEliminar = puedeEliminarInventario(rol) && ordenAbierta(orden);
  const nFotos = acta.imagenes.length;
  const archivoPdf = nombrePdf('inventario', acta.vehiculo.placa || orden.placa, numero);
  const textoPdf = !archivos.listo ? 'CARGANDO FIRMAS…' : generando ? 'GENERANDO PDF…' : 'DESCARGAR PDF';
  const botonPdf = (
    <Button onClick={() => descargar(hojaRef.current, archivoPdf)} disabled={!archivos.listo || generando}>
      {textoPdf}
    </Button>
  );
  const botonFotos = (
    <Button variant="outline" onClick={() => setFotosAbiertas(true)} disabled={nFotos === 0}>
      VER FOTOS ({nFotos})
    </Button>
  );
  const hoja = <HojaInventario numero={numero} acta={acta} archivos={archivos} />;

  return (
    <div className="inv-tab inv-hoja-tab">
      {aviso && (
        <Alert type="info" style={{ marginBottom: 14 }}>
          {aviso}
        </Alert>
      )}

      <section className="hoja-acciones grc-card" aria-label="Acta de inventario">
        <div className="hoja-acciones-info">
          <div className="hoja-acciones-label">ACTA DE INVENTARIO · {fmtOrden(numero)}</div>
          <div className="hoja-acciones-meta">
            Registrada el {fmtFechaHora(acta.fecha)} por {acta.usuario.nombre || '—'}. El acta no se puede modificar.
          </div>
        </div>
        {esMovil ? (
          <div className="hoja-acciones-fila">
            {botonPdf}
            {botonFotos}
            <MasAcciones
              etiqueta="Más acciones del inventario"
              acciones={[puedeEliminar && { label: 'ELIMINAR INVENTARIO', variant: 'danger', onClick: () => setEliminando(true) }]}
            />
          </div>
        ) : (
          <div className="hoja-acciones-botones">
            {puedeEliminar && (
              <Button variant="danger" onClick={() => setEliminando(true)}>
                ELIMINAR
              </Button>
            )}
            <Button variant="outline" onClick={() => setVisorAbierto(true)}>
              PANTALLA COMPLETA
            </Button>
            {botonFotos}
            {botonPdf}
          </div>
        )}
      </section>

      {archivos.error && <Alert type="error">{archivos.error}</Alert>}

      {esMovil ? (
        <HojaEscalada hojaRef={hojaRef} onAmpliar={() => setVisorAbierto(true)} etiquetaAmpliar={`Ampliar la hoja de inventario ${fmtOrden(numero)}`}>
          {hoja}
        </HojaEscalada>
      ) : (
        <section className="hoja-panel" aria-label="Hoja de inventario">
          <div className="hoja-panel-cab">
            <span>HOJA.PDF · CARTA · 1 PÁGINA</span>
            <span>LO QUE SE VE ES LO QUE SE DESCARGA</span>
          </div>
          <HojaEscalada hojaRef={hojaRef}>{hoja}</HojaEscalada>
        </section>
      )}

      {visorAbierto && (
        <VisorHoja
          titulo={`HOJA DE INVENTARIO · ${fmtOrden(numero)}`}
          nombreArchivo={archivoPdf}
          pdfListo={archivos.listo}
          onCerrar={cerrarVisor}
        >
          {hoja}
        </VisorHoja>
      )}
      {fotosAbiertas && (
        <VisorFotos
          titulo="FOTOS DEL INGRESO"
          etiqueta={fmtOrden(numero)}
          fotos={acta.imagenes}
          cargarBlob={cargarFotoInventario}
          onCerrar={cerrarFotos}
        />
      )}
      {eliminando && (
        <EliminarInventarioModal
          orden={orden}
          onClose={() => setEliminando(false)}
          onEliminado={() => {
            setEliminando(false);
            setActa(null);
            setCreando(false);
            toast.mostrar('Inventario eliminado', { tipo: 'exito' });
            // Recarga la ficha: aparece la observación automática con el motivo
            recargar();
          }}
        />
      )}
    </div>
  );
}
