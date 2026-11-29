import React, { useCallback, useRef, useState } from 'react';
import { Alert, Button, ConfirmDialog } from '../ui';
import { ActionBar } from '../mobile';
import AdjuntarFotos from '../AdjuntarFotos';
import FirmaCanvas from './FirmaCanvas';
import DiagramaCarroceria, { EtiquetasDano } from './DiagramaCarroceria';
import { DatosVehiculo, ListaDanos, Seccion } from './piezas';
import useFotosAdjuntas from '../../hooks/useFotosAdjuntas';
import { useEsMovil } from '../../hooks/useMediaQuery';
import { useAuth } from '../../context/AuthContext';
import * as inventarioService from '../../services/inventarioService';
import {
  CATEGORIA_INVENTARIO,
  FIRMAS_BYTES_RESERVADOS,
  INV_DOCUMENTO_FIRMA_MAX,
  INV_NOMBRE_FIRMA_MAX,
  INV_OBSERVACIONES_MAX,
  MSG_ARTICULOS_PERSONALES,
  MSG_INVENTARIO_INMUTABLE,
  NIVELES_COMBUSTIBLE,
  TIPOS_DANO,
} from '../../utils/constants';
import {
  alternarDano,
  armarDatosInventario,
  esCedulaValidaInventario,
  estadoInicial,
  indiceCombustible,
  itemsDe,
  kilometrajeValido,
  piezasCarroceria,
  piezasConDano,
  progresoInventario,
} from '../../utils/inventario';

const { TESTIGO, VIDRIO, ACCESORIO, CARROCERIA } = CATEGORIA_INVENTARIO;

// Mensaje del error al guardar (el backend manda { error, campos })
function mensajeError(e) {
  if (e.status === 413) return 'Las fotos superan el tamaño máximo del envío. Quita algunas e intenta de nuevo.';
  if (e.status === 403) return 'No tienes permiso para crear el inventario.';
  return e.message || 'No se pudo guardar el inventario.';
}

// Chip de estado de una sección: COMPLETO / EN CURSO / PENDIENTE (siempre con texto)
function EstadoChip({ listo, enCurso }) {
  const clase = listo ? 'is-listo' : enCurso ? 'is-curso' : '';
  return <span className={`inv-chip ${clase}`}>{listo ? 'COMPLETO' : enCurso ? 'EN CURSO' : 'PENDIENTE'}</span>;
}

// Formulario del acta (orden ACTIVA, sin entregar, con ingreso al taller y sin acta).
// La hoja completa se arma siempre desde el catálogo; al guardar se manda un solo multipart.
// onConflicto(): ante un 409 al crear, la pestaña revisa si otra persona ya guardó el acta
// (el backend responde un 409 genérico si dos la crean a la vez). Devuelve true si la mostró.
export default function InventarioForm({ orden, catalogo, onCreada, onConflicto }) {
  const esMovil = useEsMovil();
  const { usuario } = useAuth();
  const [estado, setEstado] = useState(() => estadoInicial(orden));
  const [herramienta, setHerramienta] = useState('GOLPE');
  const [firmas, setFirmas] = useState({ taller: false, cliente: false });
  const firmaTallerRef = useRef(null);
  const firmaClienteRef = useRef(null);
  const adjuntos = useFotosAdjuntas({ bytesReservados: FIRMAS_BYTES_RESERVADOS });
  const [confirmar, setConfirmar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [campos, setCampos] = useState({});

  const set = (patch) => setEstado((e) => ({ ...e, ...patch }));
  const setMapa = (clave, id, valor) => setEstado((e) => ({ ...e, [clave]: { ...e[clave], [id]: valor } }));
  const cambioFirmaTaller = useCallback((v) => setFirmas((f) => ({ ...f, taller: v })), []);
  const cambioFirmaCliente = useCallback((v) => setFirmas((f) => ({ ...f, cliente: v })), []);

  const testigos = itemsDe(catalogo, TESTIGO);
  const vidrios = itemsDe(catalogo, VIDRIO);
  const accesorios = itemsDe(catalogo, ACCESORIO);
  const piezas = itemsDe(catalogo, CARROCERIA);
  const { zonas, otras } = piezasCarroceria(piezas);
  const progreso = progresoInventario(catalogo, estado, firmas);
  const item = (id) => progreso.items.find((i) => i.id === id);
  const nDanos = piezasConDano(estado.danos);
  const nTestigos = testigos.filter((t) => estado.testigos[t.idItemInventario]).length;
  const nivel = indiceCombustible(estado.nivelCombustible);
  const kmInvalido = estado.kilometraje !== '' && kilometrajeValido(estado.kilometraje) === null;
  const docInvalido = estado.documentoFirmaCliente !== '' && !esCedulaValidaInventario(estado.documentoFirmaCliente);
  const listaDanos = piezas
    .filter((p) => (estado.danos[p.idItemInventario] || []).length)
    .map((p) => ({ idItemInventario: p.idItemInventario, nombre: p.nombre, tiposDano: estado.danos[p.idItemInventario] }));
  const puedeFinalizar = progreso.completo && !adjuntos.procesando && !guardando;

  const tocarPieza = (id) => setEstado((e) => ({ ...e, danos: alternarDano(e.danos, id, herramienta), sinDanos: false }));

  const finalizar = () => {
    if (!puedeFinalizar) return;
    setError('');
    setConfirmar(true);
  };

  const guardar = async () => {
    setGuardando(true);
    setError('');
    setCampos({});
    try {
      const [firmaTaller, firmaCliente] = await Promise.all([firmaTallerRef.current.aBlob(), firmaClienteRef.current.aBlob()]);
      if (!firmaTaller || !firmaCliente) throw new Error('Faltan las firmas del taller y del cliente.');
      const acta = await inventarioService.crearInventario(orden.id, {
        datos: armarDatosInventario(catalogo, estado),
        firmaTaller,
        firmaCliente,
        archivos: adjuntos.archivos,
      });
      setConfirmar(false);
      adjuntos.limpiar();
      onCreada(acta);
    } catch (e) {
      if (e.status === 409 && onConflicto && (await onConflicto())) return;
      // No se guardó nada: se conserva todo para reintentar
      setConfirmar(false);
      setGuardando(false);
      setError(mensajeError(e));
      setCampos(e.campos || {});
    }
  };

  const botonFinalizar = (
    <Button variant="primary" block className="inv-finalizar" onClick={finalizar} disabled={!puedeFinalizar}>
      {guardando ? 'GUARDANDO…' : adjuntos.procesando ? 'COMPRIMIENDO FOTOS…' : 'FINALIZAR E IMPRIMIR'}
    </Button>
  );

  const panelProgreso = (
    <aside className="inv-progreso grc-card" aria-labelledby="inv-progreso-t">
      <div className="inv-card-cab">
        <span id="inv-progreso-t" className="inv-card-titulo">
          PROGRESO
        </span>
        <span className="inv-mono inv-acento">
          {progreso.listos}/{progreso.total}
        </span>
      </div>
      <div className="inv-card-cuerpo">
        <div
          className="inv-barra"
          role="progressbar"
          aria-label="Progreso del acta"
          aria-valuemin={0}
          aria-valuemax={progreso.total}
          aria-valuenow={progreso.listos}
        >
          <div style={{ width: `${Math.round((progreso.listos / progreso.total) * 100)}%` }} />
        </div>
        <ul className="inv-checklist">
          {progreso.items.map((i) => (
            <li key={i.id} className={i.listo ? 'is-listo' : ''}>
              <span>
                {i.label}
                {i.detalle ? <span className="inv-mono inv-sub"> · {i.detalle}</span> : null}
              </span>
              <span className={`inv-mono ${i.listo ? 'inv-verde' : i.enCurso ? 'inv-acento' : 'inv-muted'}`}>
                {i.listo ? '✓ LISTO' : i.enCurso ? 'EN CURSO' : 'PENDIENTE'}
              </span>
            </li>
          ))}
        </ul>
        {listaDanos.length > 0 && (
          <div className="inv-progreso-danos">
            <span className="inv-label">DAÑOS REGISTRADOS</span>
            <ListaDanos danos={listaDanos} />
          </div>
        )}
        {error && !esMovil && <Alert type="error">{error}</Alert>}
        {!esMovil && botonFinalizar}
        {!esMovil && !progreso.completo && <p className="inv-ayuda">Completa todos los puntos para guardar el acta.</p>}
      </div>
    </aside>
  );

  return (
    <div className="inv-layout">
      <div className="inv-principal">
        <Seccion titulo="VEHÍCULO Y KILOMETRAJE" extra={<EstadoChip listo={item('km').listo} enCurso={item('km').enCurso} />}>
          <DatosVehiculo
            vehiculo={{ placa: orden.placa, ...orden.vehiculo }}
            cliente={orden.cliente}
            kmId="inv-km"
            kilometraje={
              <>
                <input
                  id="inv-km"
                  className="inv-input inv-input-km"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Ej. 85320"
                  value={estado.kilometraje}
                  aria-invalid={kmInvalido || !!campos.kilometraje}
                  aria-describedby="inv-km-ayuda"
                  onChange={(e) => set({ kilometraje: e.target.value.replace(/\D/g, '').slice(0, 7) })}
                  disabled={guardando}
                />
                <span id="inv-km-ayuda" className={`inv-ayuda${kmInvalido || campos.kilometraje ? ' is-error' : ''}`}>
                  {campos.kilometraje || 'Entero entre 0 y 9.999.999'}
                </span>
              </>
            }
          />
        </Seccion>

        <div className="inv-fila-2">
          <Seccion titulo="COMBUSTIBLE" extra={<EstadoChip listo={item('combustible').listo} />}>
            <div className="inv-combustible" role="radiogroup" aria-label="Nivel de combustible">
              {NIVELES_COMBUSTIBLE.map((n, i) => (
                <button
                  key={n.id}
                  type="button"
                  role="radio"
                  aria-checked={estado.nivelCombustible === n.id}
                  aria-label={`Nivel ${n.label}`}
                  className={`inv-nivel${nivel >= 0 && i <= nivel ? ' is-on' : ''}`}
                  onClick={() => set({ nivelCombustible: n.id })}
                  disabled={guardando}
                >
                  {n.label.toUpperCase()}
                </button>
              ))}
            </div>
            <div className="inv-combustible-escala inv-mono inv-muted">
              <span>VACÍO</span>
              <span>LLENO</span>
            </div>
          </Seccion>

          <Seccion
            titulo="TESTIGOS ACTIVOS"
            extra={
              <span className={`inv-mono ${nTestigos ? 'inv-rojo' : 'inv-muted'}`}>
                {nTestigos ? `${nTestigos} ENCENDIDO${nTestigos > 1 ? 'S' : ''}` : 'SIN ALERTAS'}
              </span>
            }
          >
            <div className="inv-testigos">
              {testigos.map((t) => {
                const on = !!estado.testigos[t.idItemInventario];
                return (
                  <button
                    key={t.idItemInventario}
                    type="button"
                    aria-pressed={on}
                    className={`inv-testigo${on ? ' is-on' : ''}`}
                    onClick={() => setMapa('testigos', t.idItemInventario, !on)}
                    disabled={guardando}
                  >
                    <span className="inv-testigo-punto" aria-hidden="true" />
                    {t.nombre}
                  </button>
                );
              })}
            </div>
          </Seccion>
        </div>

        <Seccion titulo="ESTADO DE CARROCERÍA" extra={<EstadoChip listo={item('carroceria').listo} />}>
          <div className="inv-carroceria">
            <DiagramaCarroceria
              zonas={zonas.map((z) => ({ key: z.idItemInventario, codigo: z.codigo, nombre: z.nombre, tipos: estado.danos[z.idItemInventario] || [] }))}
              onTocar={tocarPieza}
              disabled={guardando}
            />
            <div className="inv-carroceria-lado">
              <div className="inv-bloque">
                <span className="inv-label">1 · TIPO DE DAÑO</span>
                <div className="inv-herramientas" role="radiogroup" aria-label="Tipo de daño">
                  {TIPOS_DANO.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={herramienta === t.id}
                      className={`inv-herramienta${herramienta === t.id ? ' is-on' : ''}`}
                      style={herramienta === t.id ? { borderColor: t.color } : undefined}
                      onClick={() => setHerramienta(t.id)}
                    >
                      <span className="inv-etiqueta" style={{ background: t.color }} aria-hidden="true">
                        {t.corto}
                      </span>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="inv-bloque">
                <span className="inv-label">2 · TOQUE LA PIEZA · OTRAS PIEZAS</span>
                <div className="inv-otras">
                  {otras.map((p) => {
                    const tipos = estado.danos[p.idItemInventario] || [];
                    return (
                      <button
                        key={p.idItemInventario}
                        type="button"
                        className={`inv-otra${tipos.length ? ' is-marcada' : ''}`}
                        onClick={() => tocarPieza(p.idItemInventario)}
                        disabled={guardando}
                      >
                        {p.nombre}
                        <EtiquetasDano tipos={tipos} />
                      </button>
                    );
                  })}
                </div>
                <p className="inv-ayuda">Tocar una pieza agrega o quita el tipo elegido. Una pieza puede tener varios daños.</p>
              </div>
              <div className="inv-carroceria-pie">
                <span className="inv-sub">
                  {estado.sinDanos ? 'Cliente confirma: sin daños visibles.' : nDanos ? `${nDanos} pieza${nDanos > 1 ? 's' : ''} con daño.` : 'Sin piezas marcadas.'}
                </span>
                <div className="inv-acciones-mini">
                  <button
                    type="button"
                    aria-pressed={estado.sinDanos}
                    className={`inv-mini${estado.sinDanos ? ' is-verde' : ''}`}
                    onClick={() => set({ sinDanos: !estado.sinDanos, danos: {} })}
                    disabled={guardando}
                  >
                    SIN DAÑOS VISIBLES
                  </button>
                  <button type="button" className="inv-mini" onClick={() => set({ danos: {}, sinDanos: false })} disabled={guardando}>
                    LIMPIAR
                  </button>
                </div>
              </div>
            </div>
          </div>
        </Seccion>

        <div className="inv-fila-2">
          <Seccion
            titulo="VIDRIOS"
            extra={
              <button type="button" className="inv-link" onClick={() => set({ vidrios: Object.fromEntries(vidrios.map((v) => [v.idItemInventario, false])) })} disabled={guardando}>
                TODOS BUENOS
              </button>
            }
          >
            <ul className="inv-lista">
              {vidrios.map((v) => {
                const val = estado.vidrios[v.idItemInventario];
                return (
                  <li key={v.idItemInventario}>
                    <span>{v.nombre}</span>
                    <div className="inv-par" role="radiogroup" aria-label={v.nombre}>
                      <button type="button" role="radio" aria-checked={val === false} className={`inv-opcion${val === false ? ' is-verde' : ''}`} onClick={() => setMapa('vidrios', v.idItemInventario, false)} disabled={guardando}>
                        BUENO
                      </button>
                      <button type="button" role="radio" aria-checked={val === true} className={`inv-opcion${val === true ? ' is-rojo' : ''}`} onClick={() => setMapa('vidrios', v.idItemInventario, true)} disabled={guardando}>
                        DAÑO
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Seccion>

          <Seccion
            titulo="DOCUMENTOS Y ACCESORIOS"
            extra={
              <span className="inv-cab-acciones">
                <span className="inv-mono inv-sub">{item('accesorios').detalle}</span>
                <button type="button" className="inv-link" onClick={() => set({ accesorios: Object.fromEntries(accesorios.map((a) => [a.idItemInventario, true])) })} disabled={guardando}>
                  TODO SÍ
                </button>
              </span>
            }
          >
            <ul className="inv-lista inv-lista-scroll">
              {accesorios.map((a) => {
                const val = estado.accesorios[a.idItemInventario];
                return (
                  <li key={a.idItemInventario}>
                    <span>{a.nombre}</span>
                    <div className="inv-par" role="radiogroup" aria-label={a.nombre}>
                      <button type="button" role="radio" aria-checked={val === true} className={`inv-opcion inv-opcion-corta${val === true ? ' is-acento' : ''}`} onClick={() => setMapa('accesorios', a.idItemInventario, true)} disabled={guardando}>
                        SÍ
                      </button>
                      <button type="button" role="radio" aria-checked={val === false} className={`inv-opcion inv-opcion-corta${val === false ? ' is-gris' : ''}`} onClick={() => setMapa('accesorios', a.idItemInventario, false)} disabled={guardando}>
                        NO
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Seccion>
        </div>

        <Seccion
          titulo="FOTOS Y OBSERVACIONES"
          extra={<span className="inv-mono inv-sub">{adjuntos.fotos.length ? `${adjuntos.fotos.length} FOTO${adjuntos.fotos.length > 1 ? 'S' : ''}` : 'OPCIONAL'}</span>}
        >
          <AdjuntarFotos adjuntos={adjuntos} disabled={guardando} />
          <label htmlFor="inv-obs" className="inv-label inv-label-campo">
            OBSERVACIONES
          </label>
          <textarea
            id="inv-obs"
            className="inv-input"
            rows={4}
            maxLength={INV_OBSERVACIONES_MAX}
            placeholder="Golpes previos, objetos de valor declarados, solicitudes del cliente…"
            value={estado.observaciones}
            onChange={(e) => set({ observaciones: e.target.value })}
            disabled={guardando}
          />
          <div className="inv-contador inv-mono inv-muted">
            {estado.observaciones.length}/{INV_OBSERVACIONES_MAX}
          </div>
        </Seccion>

        <Seccion titulo="ACEPTACIÓN Y FIRMAS" extra={<EstadoChip listo={item('firmas').listo} enCurso={item('firmas').enCurso} />}>
          <div className="inv-aviso">{MSG_ARTICULOS_PERSONALES}</div>
          <div className="inv-firmas">
            <div className="inv-firma-col">
              <FirmaCanvas id="inv-firma-taller" etiqueta="FIRMA TALLER (RECIBE)" ref={firmaTallerRef} onCambio={cambioFirmaTaller} disabled={guardando} />
              <div className="inv-firmante">
                <span className="inv-firmante-nombre">{usuario ? usuario.nombre : '—'}</span>
                <span className="inv-mono inv-muted">C.C.</span>
              </div>
            </div>
            <div className="inv-firma-col">
              <FirmaCanvas id="inv-firma-cliente" etiqueta="FIRMA CLIENTE (ENTREGA)" ref={firmaClienteRef} onCambio={cambioFirmaCliente} disabled={guardando} />
              <div className="inv-firmante-campos">
                <div>
                  <label htmlFor="inv-firma-nombre" className="inv-label inv-label-campo">
                    NOMBRE DE QUIEN FIRMA
                  </label>
                  <input
                    id="inv-firma-nombre"
                    className="inv-input"
                    maxLength={INV_NOMBRE_FIRMA_MAX}
                    autoComplete="off"
                    value={estado.nombreFirmaCliente}
                    aria-invalid={!estado.nombreFirmaCliente.trim() || !!campos.nombreFirmaCliente}
                    onChange={(e) => set({ nombreFirmaCliente: e.target.value })}
                    disabled={guardando}
                  />
                  {campos.nombreFirmaCliente && <span className="inv-ayuda is-error">{campos.nombreFirmaCliente}</span>}
                </div>
                <div>
                  <label htmlFor="inv-firma-doc" className="inv-label inv-label-campo">
                    C.C.
                  </label>
                  <input
                    id="inv-firma-doc"
                    className="inv-input"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={INV_DOCUMENTO_FIRMA_MAX}
                    value={estado.documentoFirmaCliente}
                    aria-invalid={docInvalido || !!campos.documentoFirmaCliente}
                    onChange={(e) => set({ documentoFirmaCliente: e.target.value.replace(/\D/g, '').slice(0, INV_DOCUMENTO_FIRMA_MAX) })}
                    disabled={guardando}
                  />
                  {(docInvalido || campos.documentoFirmaCliente) && (
                    <span className="inv-ayuda is-error">{campos.documentoFirmaCliente || 'Solo dígitos, máximo 10.'}</span>
                  )}
                </div>
                <p className="inv-ayuda">Puede firmar otra persona (un familiar, el conductor de la grúa): escribe sus datos.</p>
              </div>
            </div>
          </div>
        </Seccion>
      </div>

      {panelProgreso}

      {esMovil && (
        <ActionBar>
          <div className="inv-barra-movil">
            {error && <Alert type="error">{error}</Alert>}
            <div className="inv-barra-movil-fila">
              <span className="inv-mono inv-acento">
                {progreso.listos}/{progreso.total}
              </span>
              {botonFinalizar}
            </div>
          </div>
        </ActionBar>
      )}

      <ConfirmDialog
        open={confirmar}
        title="Guardar el acta"
        message={`${MSG_INVENTARIO_INMUTABLE} Si tiene un error habrá que eliminarla y hacerla de nuevo.`}
        confirmLabel="GUARDAR E IMPRIMIR"
        busy={guardando}
        onConfirm={guardar}
        onCancel={() => setConfirmar(false)}
      />
    </div>
  );
}
