import React from 'react';
import { Alert, Button } from '../ui';
import DiagramaCarroceria, { EtiquetasDano } from './DiagramaCarroceria';
import { DatosVehiculo, ListaDanos, Seccion } from './piezas';
import { CATEGORIA_INVENTARIO, MSG_ARTICULOS_PERSONALES, NIVELES_COMBUSTIBLE } from '../../utils/constants';
import { ZONAS_DIAGRAMA, fmtKm, indiceCombustible, itemsDe } from '../../utils/inventario';
import { fmtFechaHora, fmtOrden } from '../../utils/format';

const { TESTIGO, VIDRIO, ACCESORIO } = CATEGORIA_INVENTARIO;
const CODIGOS_ZONA = new Set(ZONAS_DIAGRAMA.map((z) => z.codigo));

// Acta guardada, en solo lectura: los mismos bloques del formulario sin poder editarlos.
// archivos: useArchivosInventario(acta) · puedeEliminar: ADMIN/GERENTE con la orden abierta.
export default function ActaInventario({ orden, acta, archivos, puedeEliminar, onImprimir, onEliminar }) {
  const nivel = indiceCombustible(acta.nivelCombustible);
  const testigos = itemsDe(acta.detalles, TESTIGO);
  const encendidos = testigos.filter((t) => t.marcado).length;
  const otrasConDano = acta.danos.filter((d) => !CODIGOS_ZONA.has(d.codigo));

  return (
    <div className="inv-acta">
      <div className="inv-acta-cab grc-card">
        <div>
          <div className="inv-label">HOJA DE INVENTARIO · {fmtOrden(orden.numero ?? orden.id)}</div>
          <div className="inv-acta-meta">
            Registrada el {fmtFechaHora(acta.fecha)} por {acta.usuario.nombre || '—'}. El acta no se puede modificar.
          </div>
        </div>
        <div className="inv-acta-botones">
          {puedeEliminar && (
            <Button variant="danger" onClick={onEliminar}>
              ELIMINAR INVENTARIO
            </Button>
          )}
          <Button variant="primary" onClick={onImprimir}>
            VISTA PREVIA / IMPRIMIR
          </Button>
        </div>
      </div>

      {archivos.error && <Alert type="error">{archivos.error}</Alert>}

      <Seccion titulo="VEHÍCULO Y KILOMETRAJE">
        <DatosVehiculo vehiculo={acta.vehiculo} cliente={acta.cliente} kilometraje={<span className="inv-dato-mono">{fmtKm(acta.kilometraje)}</span>} />
      </Seccion>

      <div className="inv-fila-2">
        <Seccion titulo="COMBUSTIBLE" extra={<span className="inv-mono inv-sub">{(NIVELES_COMBUSTIBLE[nivel] || {}).label?.toUpperCase()}</span>}>
          <div className="inv-combustible" aria-label={`Nivel de combustible: ${(NIVELES_COMBUSTIBLE[nivel] || {}).label || '—'}`} role="img">
            {NIVELES_COMBUSTIBLE.map((n, i) => (
              <span key={n.id} className={`inv-nivel${i <= nivel ? ' is-on' : ''}`} aria-hidden="true">
                {n.label.toUpperCase()}
              </span>
            ))}
          </div>
        </Seccion>
        <Seccion
          titulo="TESTIGOS ACTIVOS"
          extra={
            <span className={`inv-mono ${encendidos ? 'inv-rojo' : 'inv-muted'}`}>
              {encendidos ? `${encendidos} ENCENDIDO${encendidos > 1 ? 'S' : ''}` : 'SIN ALERTAS'}
            </span>
          }
        >
          <ul className="inv-testigos" aria-label="Testigos del tablero">
            {testigos.map((t) => (
              <li key={t.idItemInventario} className={`inv-testigo${t.marcado ? ' is-on' : ''}`}>
                <span className="inv-testigo-punto" aria-hidden="true" />
                {t.nombre}
                <span className="grc-visually-hidden">{t.marcado ? ': encendido' : ': apagado'}</span>
              </li>
            ))}
          </ul>
        </Seccion>
      </div>

      <Seccion
        titulo="ESTADO DE CARROCERÍA"
        extra={<span className="inv-mono inv-sub">{acta.piezasConDano ? `${acta.piezasConDano} PIEZA${acta.piezasConDano > 1 ? 'S' : ''} CON DAÑO` : 'SIN DAÑOS'}</span>}
      >
        <div className="inv-carroceria">
          <DiagramaCarroceria zonas={acta.danos.map((d) => ({ codigo: d.codigo, nombre: d.nombre, tipos: d.tiposDano }))} />
          <div className="inv-carroceria-lado">
            <span className="inv-label">DAÑOS REGISTRADOS</span>
            {acta.danos.length ? <ListaDanos danos={acta.danos} /> : <p className="inv-sub">Sin daños visibles.</p>}
            {otrasConDano.length > 0 && (
              <div className="inv-otras">
                {otrasConDano.map((d) => (
                  <span key={d.idItemInventario} className="inv-otra is-marcada">
                    {d.nombre}
                    <EtiquetasDano tipos={d.tiposDano} />
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </Seccion>

      <div className="inv-fila-2">
        <Seccion titulo="VIDRIOS">
          <ul className="inv-lista">
            {itemsDe(acta.detalles, VIDRIO).map((v) => (
              <li key={v.idItemInventario}>
                <span>{v.nombre}</span>
                <span className={`inv-opcion is-fija ${v.marcado ? 'is-rojo' : 'is-verde'}`}>{v.marcado ? 'DAÑO' : 'BUENO'}</span>
              </li>
            ))}
          </ul>
        </Seccion>
        <Seccion titulo="DOCUMENTOS Y ACCESORIOS">
          <ul className="inv-lista">
            {itemsDe(acta.detalles, ACCESORIO).map((a) => (
              <li key={a.idItemInventario}>
                <span>{a.nombre}</span>
                <span className={`inv-opcion inv-opcion-corta is-fija ${a.marcado ? 'is-acento' : 'is-gris'}`}>{a.marcado ? 'SÍ' : 'NO'}</span>
              </li>
            ))}
          </ul>
        </Seccion>
      </div>

      <Seccion titulo="FOTOS Y OBSERVACIONES" extra={<span className="inv-mono inv-sub">{acta.imagenes.length} FOTO{acta.imagenes.length === 1 ? '' : 'S'}</span>}>
        {acta.imagenes.length > 0 && (
          <div className="inv-fotos">
            {!archivos.listo && <span className="inv-mono inv-muted">CARGANDO FOTOS…</span>}
            {archivos.fotos.map((f) => (
              <img key={f.id} src={f.url} alt={f.nombre || 'Foto del inventario'} />
            ))}
          </div>
        )}
        <span className="inv-label inv-label-campo">OBSERVACIONES</span>
        <p className="inv-obs-texto">{acta.observaciones || 'Sin observaciones.'}</p>
      </Seccion>

      <Seccion titulo="ACEPTACIÓN Y FIRMAS">
        <div className="inv-aviso">{MSG_ARTICULOS_PERSONALES}</div>
        <div className="inv-firmas">
          <div className="inv-firma-col">
            <span className="inv-label">FIRMA TALLER (RECIBE)</span>
            <div className="inv-firma-img">{archivos.firmaTaller && <img src={archivos.firmaTaller} alt="Firma del taller" />}</div>
            <div className="inv-firmante">
              <span className="inv-firmante-nombre">{acta.usuario.nombre || '—'}</span>
              <span className="inv-mono inv-muted">C.C.</span>
            </div>
          </div>
          <div className="inv-firma-col">
            <span className="inv-label">FIRMA CLIENTE (ENTREGA)</span>
            <div className="inv-firma-img">{archivos.firmaCliente && <img src={archivos.firmaCliente} alt="Firma del cliente" />}</div>
            <div className="inv-firmante">
              <span className="inv-firmante-nombre">{acta.nombreFirmaCliente}</span>
              <span className="inv-mono inv-muted">C.C. {acta.documentoFirmaCliente}</span>
            </div>
          </div>
        </div>
      </Seccion>
    </div>
  );
}
