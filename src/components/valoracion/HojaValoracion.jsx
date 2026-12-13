import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Card, Mono } from '../ui';
import { ActionBar, BottomSheet, Segmented, Stepper, useToast } from '../mobile';
import { useEsMovil } from '../../hooks/useMediaQuery';
import useFotosAdjuntas from '../../hooks/useFotosAdjuntas';
import { colorTextoTag } from './colorTextoTag';
import PiezaAutocomplete from './PiezaAutocomplete';
import { normalizarTexto } from '../../utils/piezasCatalogo';
import * as valoracionService from '../../services/valoracionService';
import { ACCION_PIEZA, CANTIDAD_MAX, FILTROS_VALORACION, GRAVEDADES, accionLlevaGravedad, cantidadValida } from '../../utils/constants';
import { fmtOrden, fmtPlaca } from '../../utils/format';
import { agruparBloques, estadoValoracionTag } from '../../utils/valoracionExport';
import '../../styles/Valoracion.css';

const ACCIONES = [ACCION_PIEZA.REPARAR, ACCION_PIEZA.SUSTITUIR, ACCION_PIEZA.PINTAR, ACCION_PIEZA.DESMONTE_MONTE];
// Móvil: mismo orden que los bloques de la hoja (Sustituir / Reparar / Pintar / D/M)
const OPCIONES_ACCION = Object.values(ACCION_PIEZA).map((a) => ({ id: a, label: a }));
const OPCIONES_GRAVEDAD = GRAVEDADES.map((g) => ({ id: g, label: g }));

const IconoBorrar = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2" />
    <path d="M19 6l-1 14H6L5 6" />
  </svg>
);

const IconoCerrar = ({ size = 12, grosor = 2.4 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={grosor} strokeLinecap="round" aria-hidden="true">
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);

let idSeq = 0;
const idLocal = (prefijo) => `${prefijo}-${Date.now()}-${idSeq++}`;
// Crear/editar la hoja de valoración de una orden (HU-28). Guardado único: al confirmar se envían
// en una sola petición descripción + piezas + fotos nuevas + fotos a quitar. Es todo o nada: si
// algo falla no se guarda nada y el formulario conserva lo escrito para reintentar.
export default function HojaValoracion({ orden, valoracion, onSaved, onCancel }) {
  const esMovil = useEsMovil();
  const toast = useToast();
  const [descripcion, setDescripcion] = useState((valoracion && valoracion.descripcion) || '');
  const [piezas, setPiezas] = useState(() =>
    ((valoracion && valoracion.detalles) || []).map((d) => ({
      id: idLocal('p'),
      pieza: d.pieza,
      accion: d.accion,
      gravedad: d.gravedad || null,
      cantidad: d.cantidad ?? 1,
      observacion: d.observacion ?? null, // sin campo en pantalla, pero el PUT reemplaza la hoja: se conserva
    }))
  );
  // Fotos ya guardadas en el backend (con id) y fotos nuevas elegidas ahora (validadas por useFotosAdjuntas)
  const [fotosGuardadas, setFotosGuardadas] = useState([]);
  const adjuntos = useFotosAdjuntas();
  const [fotosEliminadas, setFotosEliminadas] = useState([]);
  const [piezaNombre, setPiezaNombre] = useState('');
  const [piezaCantidad, setPiezaCantidad] = useState('1');
  const [piezaAccion, setPiezaAccion] = useState(ACCION_PIEZA.REPARAR);
  const [piezaGravedad, setPiezaGravedad] = useState(GRAVEDADES[0]);
  // "También pintar": con Reparación, agrega además la fila de Pintura (marcada por defecto)
  const [tambienPintar, setTambienPintar] = useState(true);
  const [sheetPieza, setSheetPieza] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const camaraRef = useRef(null);
  const archivosRef = useRef(null);

  useEffect(() => {
    let activo = true;
    const creadas = [];
    const existentes = (valoracion && valoracion.imagenes) || [];
    (async () => {
      const iniciales = await Promise.all(
        existentes.map(async (f) => {
          try {
            const blob = await valoracionService.getImagenBlob(f.id);
            const url = URL.createObjectURL(blob);
            creadas.push(url);
            return { key: idLocal('f'), id: f.id, file: null, url, nombre: f.nombre || '' };
          } catch {
            return { key: idLocal('f'), id: f.id, file: null, url: '', nombre: f.nombre || '' };
          }
        })
      );
      if (activo) setFotosGuardadas(iniciales);
      else creadas.forEach((u) => URL.revokeObjectURL(u));
    })();
    return () => {
      activo = false;
      creadas.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [valoracion]);

  const fotos = [...fotosGuardadas, ...adjuntos.fotos];
  const bloques = useMemo(() => agruparBloques(piezas), [piezas]);
  const cantidadesValidas = piezas.every((p) => cantidadValida(p.cantidad) !== null);
  const puedeGuardar = piezas.length > 0 && cantidadesValidas && !guardando && !adjuntos.procesando;
  const puedeAgregar = piezaNombre.trim() !== '' && cantidadValida(piezaCantidad) !== null;
  // El autocompletar no sugiere piezas ya agregadas con la acción elegida
  const piezasMismaAccion = useMemo(() => piezas.filter((p) => p.accion === piezaAccion).map((p) => p.pieza), [piezas, piezaAccion]);

  const estadoActual = !valoracion ? FILTROS_VALORACION.SIN_VALORAR : valoracion.cargadaCesvi ? FILTROS_VALORACION.CARGADAS : FILTROS_VALORACION.SIN_CARGAR;
  const tag = estadoValoracionTag(estadoActual);

  const conPintura = piezaAccion === ACCION_PIEZA.REPARAR && tambienPintar;

  const agregarPieza = () => {
    const nombre = piezaNombre.trim();
    const cantidad = cantidadValida(piezaCantidad);
    if (!nombre || cantidad === null) return;
    const fila = (accion) => ({
      id: idLocal('p'),
      pieza: nombre,
      accion,
      gravedad: accionLlevaGravedad(accion) ? piezaGravedad : null,
      cantidad,
      observacion: null,
    });
    setPiezas((prev) => {
      const nuevas = [fila(piezaAccion)];
      // La fila de Pintura no se duplica si esa pieza ya está en Pintura (sin distinguir mayúsculas,
      // tildes ni espacios, como el autocompletar). Las dos filas quedan independientes.
      const yaEnPintura = prev.some((p) => p.accion === ACCION_PIEZA.PINTAR && normalizarTexto(p.pieza) === normalizarTexto(nombre));
      if (conPintura && !yaEnPintura) nuevas.push(fila(ACCION_PIEZA.PINTAR));
      return [...prev, ...nuevas];
    });
    setPiezaNombre('');
    setPiezaCantidad('1');
    setTambienPintar(true);
  };

  // Mientras se escribe se guarda el texto tal cual; se valida al guardar (y deshabilita el botón)
  const cambiarCantidad = (id, valor) => setPiezas((prev) => prev.map((p) => (p.id === id ? { ...p, cantidad: valor } : p)));

  const onCantidadKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      agregarPieza();
    }
  };

  const eliminarPieza = (id) => setPiezas((prev) => prev.filter((p) => p.id !== id));

  const agregarArchivos = (fileList) => adjuntos.agregar(fileList);

  const eliminarFoto = (key) => {
    const guardada = fotosGuardadas.find((f) => f.key === key);
    if (!guardada) {
      adjuntos.quitar(key); // foto nueva: el hook libera su object URL
      return;
    }
    if (guardada.id) setFotosEliminadas((ids) => [...ids, guardada.id]);
    setFotosGuardadas((prev) => prev.filter((f) => f.key !== key));
  };

  // Móvil: la pieza se agrega desde una hoja inferior
  const abrirSheetPieza = () => {
    setPiezaNombre('');
    setPiezaCantidad('1');
    setSheetPieza(true);
  };

  const agregarDesdeSheet = () => {
    if (!puedeAgregar) return;
    agregarPieza();
    setSheetPieza(false);
  };

  const guardar = async () => {
    if (!puedeGuardar) return;
    setGuardando(true);
    setError('');
    try {
      const payload = {
        descripcion: descripcion.trim(),
        detalles: piezas.map((p) => ({
          pieza: p.pieza,
          accion: p.accion,
          gravedad: accionLlevaGravedad(p.accion) ? p.gravedad : null,
          cantidad: cantidadValida(p.cantidad),
          observacion: p.observacion ?? null,
        })),
      };
      // Una sola petición: si falla, no se llama a onSaved y piezas y fotos siguen en el formulario
      const guardada = await valoracionService.guardarValoracion(orden.id, payload, !valoracion, adjuntos.archivos, fotosEliminadas);
      onSaved(guardada);
      if (esMovil) toast.mostrar('Hoja de valoración guardada', { tipo: 'exito' });
    } catch (e) {
      setError(e.message || 'No se pudo guardar la hoja de valoración.');
    } finally {
      setGuardando(false);
    }
  };

  const nota =
    piezas.length === 0
      ? 'Agrega al menos una pieza para poder guardar la hoja.'
      : !cantidadesValidas
        ? `Revisa las cantidades: deben ser números enteros entre 1 y ${CANTIDAD_MAX}.`
        : 'Al guardar se genera el PDF de la hoja y el ZIP de fotografías.';

  // Entradas de archivo ocultas: cámara trasera y galería/archivos (las comparten escritorio y móvil)
  // El tope de 150 es por envío: cuenta solo las fotos nuevas, no las ya guardadas
  const estadoFotosNuevas = adjuntos.procesando && adjuntos.progreso
    ? ` · COMPRIMIENDO ${adjuntos.progreso.hechas}/${adjuntos.progreso.total}`
    : adjuntos.fotos.length > 0
      ? ` · NUEVAS ${adjuntos.fotos.length}/${adjuntos.max}`
      : '';

  const inputsArchivo = (
    <>
      <input
        ref={camaraRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        data-testid="hoja-input-camara"
        onChange={(e) => {
          agregarArchivos(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={archivosRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: 'none' }}
        data-testid="hoja-input-galeria"
        onChange={(e) => {
          agregarArchivos(e.target.files);
          e.target.value = '';
        }}
      />
    </>
  );

  // Solo con Reparación: agrega además la fila de Pintura con la misma pieza, cantidad y gravedad
  const casillaPintar = (id) =>
    piezaAccion === ACCION_PIEZA.REPARAR && (
      <label className="hoja-tambien-pintar" htmlFor={id}>
        <input id={id} type="checkbox" checked={tambienPintar} onChange={(e) => setTambienPintar(e.target.checked)} />
        <span>También pintar</span>
      </label>
    );

  const avisos = (
    <>
      {valoracion && valoracion.cargadaCesvi && (
        <Alert type="info" style={{ marginTop: 14 }}>
          Esta hoja ya fue cargada a CESVI; si cambias el alcance, vuelve a subirla.
        </Alert>
      )}
      {error && (
        <Alert type="error" style={{ marginTop: 14 }}>
          {error}
        </Alert>
      )}
    </>
  );

  // ───────── Móvil: tarea a pantalla completa (el AppBar pinta el título y la ✕) ─────────
  if (esMovil) {
    return (
      <div className="hoja-movil">
        <div className="hoja-movil-meta">
          <span className="hoja-movil-tag" style={{ color: colorTextoTag(tag.color) }}>
            {valoracion ? 'EDITANDO' : tag.label}
          </span>
          <span className="hoja-movil-sub">
            {orden.vehiculoTexto} · {fmtOrden(orden.numero)}
          </span>
        </div>

        {avisos}

        <label htmlFor="hoja-descripcion" className="hoja-movil-label">
          DESCRIPCIÓN GENERAL DEL DAÑO
        </label>
        <textarea
          id="hoja-descripcion"
          className="hoja-movil-textarea"
          rows={3}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder="Impacto lateral izquierdo a baja velocidad…"
        />

        <section className="hoja-movil-card" aria-labelledby="hoja-movil-piezas-t">
          <div className="hoja-movil-card-head">
            <span id="hoja-movil-piezas-t" className="hoja-movil-card-title">
              Piezas · {piezas.length}
            </span>
            <button type="button" className="hoja-movil-agregar" onClick={abrirSheetPieza}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <path d="M5 12h14" />
                <path d="M12 5v14" />
              </svg>
              AGREGAR PIEZA
            </button>
          </div>
          {bloques.map((b) => (
            <div key={b.titulo}>
              <div className="hoja-movil-bloque">{b.titulo}</div>
              {b.items.map((p) => (
                <div className="hoja-movil-pieza" key={p.id}>
                  <div className="hoja-movil-pieza-top">
                    <div className="hoja-movil-pieza-textos">
                      <div className="hoja-movil-pieza-nombre">{p.pieza}</div>
                      <div className="hoja-movil-pieza-grav">{p.gravedad ? `GRAVEDAD ${p.gravedad}` : 'SIN GRAVEDAD'}</div>
                    </div>
                    <button type="button" className="hoja-movil-del" aria-label={`Quitar ${p.pieza}`} onClick={() => eliminarPieza(p.id)}>
                      <IconoBorrar size={18} />
                    </button>
                  </div>
                  <div className="hoja-movil-cant" role="group" aria-label={`Cantidad de ${p.pieza}`}>
                    <Stepper valor={cantidadValida(p.cantidad) ?? 1} min={1} max={CANTIDAD_MAX} onChange={(n) => cambiarCantidad(p.id, n)} />
                  </div>
                </div>
              ))}
              {!b.items.length && <div className="hoja-movil-vacio">{b.vacio}</div>}
            </div>
          ))}
        </section>

        <section className="hoja-movil-card hoja-movil-card-pad" aria-labelledby="hoja-movil-fotos-t">
          <div className="hoja-movil-fotos-head">
            <span id="hoja-movil-fotos-t" className="hoja-movil-card-title">
              Fotografías
            </span>
            <span className="hoja-movil-conteo">
              {fotos.length} {fotos.length === 1 ? 'FOTO' : 'FOTOS'}
              {estadoFotosNuevas}
            </span>
          </div>
          <div className="hoja-movil-fotos-botones">
            <button type="button" className="hoja-movil-foto-btn hoja-movil-foto-btn-camara" onClick={() => camaraRef.current && camaraRef.current.click()}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3Z" />
                <circle cx="12" cy="13" r="3" />
              </svg>
              TOMAR FOTO
            </button>
            <button type="button" className="hoja-movil-foto-btn" onClick={() => archivosRef.current && archivosRef.current.click()}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="9" cy="9" r="2" />
                <path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
              </svg>
              GALERÍA
            </button>
            {inputsArchivo}
          </div>
          {adjuntos.error && (
            <Alert type="error" style={{ marginTop: 12 }}>
              {adjuntos.error}
            </Alert>
          )}
          {fotos.length > 0 && (
            <div className="hoja-movil-fotos-grid">
              {fotos.map((f, i) => (
                <div className="hoja-movil-foto" key={f.key}>
                  {f.url ? <img src={f.url} alt={f.nombre || `Fotografía ${i + 1} de la valoración`} /> : <span className="hoja-movil-foto-label">FOTO {String(i + 1).padStart(2, '0')}</span>}
                  <button type="button" className="hoja-movil-foto-quitar" aria-label={`Quitar foto ${f.nombre || i + 1}`} onClick={() => eliminarFoto(f.key)}>
                    <span aria-hidden="true">
                      <IconoCerrar size={12} grosor={2.6} />
                    </span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <ActionBar sobreNav={false} className="hoja-movil-barra">
          <div className="hoja-movil-guardar">
            <div className="hoja-movil-nota" aria-live="polite">
              {nota}
            </div>
            <Button block className="hoja-movil-guardar-btn" onClick={guardar} disabled={!puedeGuardar}>
              {guardando ? 'GUARDANDO…' : 'GUARDAR VALORACIÓN'}
            </Button>
          </div>
        </ActionBar>

        <BottomSheet
          open={sheetPieza}
          onClose={() => setSheetPieza(false)}
          title="Agregar pieza"
          subtitle={`Hoja de valoración · ${fmtPlaca(orden.placa)}`}
          footer={
            <>
              <Button variant="outline" onClick={() => setSheetPieza(false)}>
                CANCELAR
              </Button>
              <Button onClick={agregarDesdeSheet} disabled={!puedeAgregar}>
                AGREGAR A LA HOJA
              </Button>
            </>
          }
        >
          <label htmlFor="hoja-sheet-nombre" className="hoja-movil-label hoja-movil-label-primero">
            NOMBRE DE LA PIEZA
          </label>
          <PiezaAutocomplete
            id="hoja-sheet-nombre"
            className="hoja-movil-input"
            value={piezaNombre}
            onChange={setPiezaNombre}
            onEnter={agregarDesdeSheet}
            excluir={piezasMismaAccion}
            placeholder="Guardafango delantero izquierdo"
          />
          <div className="hoja-movil-label" aria-hidden="true">
            ACCIÓN
          </div>
          <Segmented opciones={OPCIONES_ACCION} valor={piezaAccion} onChange={setPiezaAccion} ariaLabel="Acción sobre la pieza" />
          {accionLlevaGravedad(piezaAccion) && (
            <>
              <div className="hoja-movil-label" aria-hidden="true">
                GRAVEDAD
              </div>
              <Segmented opciones={OPCIONES_GRAVEDAD} valor={piezaGravedad} onChange={setPiezaGravedad} ariaLabel="Gravedad" />
            </>
          )}
          {casillaPintar('hoja-sheet-pintar')}
          <div className="hoja-movil-sheet-cant">
            <Stepper
              id="hoja-sheet-cantidad"
              label="CANTIDAD"
              valor={cantidadValida(piezaCantidad) ?? 1}
              min={1}
              max={CANTIDAD_MAX}
              onChange={(n) => setPiezaCantidad(String(n))}
            />
          </div>
        </BottomSheet>
      </div>
    );
  }

  return (
    <div>
      <div className="hoja-head">
        <div>
          <div className="hoja-title">HOJA DE VALORACIÓN · {fmtPlaca(orden.placa)}</div>
          <Mono color={tag.color} style={{ marginTop: 6, display: 'inline-block' }}>
            {tag.label}
          </Mono>
          <div className="hoja-sub">
            {orden.vehiculoTexto} · {orden.cliente && orden.cliente.nombre} · {fmtOrden(orden.numero)}
          </div>
        </div>
        {onCancel && (
          <Button variant="outline" onClick={onCancel}>
            ← VOLVER ATRÁS
          </Button>
        )}
      </div>

      {avisos}

      <div className="hoja-grid">
        <div className="hoja-col">
          <Card style={{ padding: 16 }}>
            <label htmlFor="hoja-descripcion">DESCRIPCIÓN GENERAL DEL DAÑO</label>
            <textarea
              id="hoja-descripcion"
              rows={3}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Impacto lateral izquierdo a baja velocidad…"
              style={{ resize: 'vertical' }}
            />
          </Card>

          <Card style={{ padding: 16 }}>
            <div className="grc-panel-title" style={{ fontSize: 15 }}>
              Agregar pieza
            </div>
            <div className="hoja-pieza-campos">
              <div>
                <label htmlFor="hoja-pieza-nombre">NOMBRE DE LA PIEZA</label>
                <PiezaAutocomplete
                  id="hoja-pieza-nombre"
                  value={piezaNombre}
                  onChange={setPiezaNombre}
                  onEnter={agregarPieza}
                  excluir={piezasMismaAccion}
                  placeholder="Guardafango delantero izquierdo"
                />
              </div>
              <div>
                <label htmlFor="hoja-pieza-cantidad">CANTIDAD</label>
                <input
                  id="hoja-pieza-cantidad"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={CANTIDAD_MAX}
                  step={1}
                  value={piezaCantidad}
                  onChange={(e) => setPiezaCantidad(e.target.value)}
                  onKeyDown={onCantidadKeyDown}
                  aria-invalid={cantidadValida(piezaCantidad) === null}
                />
              </div>
            </div>
            <div className="hoja-segmento" role="group" aria-label="Acción sobre la pieza">
              {ACCIONES.map((a) => (
                <button
                  key={a}
                  type="button"
                  className={`hoja-seg-btn ${piezaAccion === a ? 'is-active' : ''}`}
                  aria-pressed={piezaAccion === a}
                  onClick={() => setPiezaAccion(a)}
                >
                  {a}
                </button>
              ))}
            </div>
            {accionLlevaGravedad(piezaAccion) && (
              <div style={{ marginTop: 13 }}>
                <label htmlFor="hoja-pieza-gravedad">GRAVEDAD</label>
                <select id="hoja-pieza-gravedad" value={piezaGravedad} onChange={(e) => setPiezaGravedad(e.target.value)}>
                  {GRAVEDADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {casillaPintar('hoja-pieza-pintar')}
            <Button block style={{ marginTop: 14 }} onClick={agregarPieza} disabled={!puedeAgregar}>
              AGREGAR A LA HOJA
            </Button>
          </Card>

          <Card style={{ overflow: 'hidden' }}>
            <div className="hoja-card-head">
              <span className="grc-panel-title" style={{ fontSize: 15 }}>
                Piezas
              </span>
              <Mono color="var(--sub)">
                {piezas.length} {piezas.length === 1 ? 'PIEZA' : 'PIEZAS'}
              </Mono>
            </div>
            {bloques.map((b) => (
              <div key={b.titulo}>
                <div className="hoja-bloque-titulo">{b.titulo}</div>
                {b.items.map((p) => (
                  <div className="hoja-pieza-row" key={p.id}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13 }}>{p.pieza}</div>
                      <Mono color="var(--line)" style={{ marginTop: 4, display: 'block' }}>
                        {p.gravedad ? `GRAVEDAD ${p.gravedad}` : 'SIN GRAVEDAD'}
                      </Mono>
                    </div>
                    <div className="hoja-pieza-acciones">
                      <input
                        type="number"
                        className="hoja-pieza-cant"
                        inputMode="numeric"
                        min={1}
                        max={CANTIDAD_MAX}
                        step={1}
                        value={p.cantidad}
                        onChange={(e) => cambiarCantidad(p.id, e.target.value)}
                        aria-label={`Cantidad de ${p.pieza}`}
                        aria-invalid={cantidadValida(p.cantidad) === null}
                      />
                      <button type="button" className="hoja-pieza-del" aria-label={`Quitar ${p.pieza}`} onClick={() => eliminarPieza(p.id)}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <path d="M3 6h18" />
                          <path d="M8 6V4h8v2" />
                          <path d="M19 6l-1 14H6L5 6" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}
                {!b.items.length && <div className="hoja-bloque-vacio">{b.vacio}</div>}
              </div>
            ))}
          </Card>
        </div>

        <div className="hoja-col">
          <Card style={{ padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span className="grc-panel-title" style={{ fontSize: 15 }}>
                Fotografías
              </span>
              <Mono color="var(--sub)">
                {fotos.length} {fotos.length === 1 ? 'FOTO' : 'FOTOS'}
                {estadoFotosNuevas}
              </Mono>
            </div>
            <div className="hoja-fotos-botones">
              <Button variant="outline" onClick={() => camaraRef.current && camaraRef.current.click()}>
                TOMAR FOTO
              </Button>
              <Button variant="outline" onClick={() => archivosRef.current && archivosRef.current.click()}>
                SUBIR ARCHIVOS
              </Button>
              {inputsArchivo}
            </div>
            {adjuntos.error && (
              <Alert type="error" style={{ marginTop: 12 }}>
                {adjuntos.error}
              </Alert>
            )}
            {fotos.length > 0 && (
              <div className="hoja-fotos-grid">
                {fotos.map((f) => (
                  <div className="hoja-foto-item" key={f.key}>
                    {f.url ? <img src={f.url} alt={f.nombre || 'Fotografía de la valoración'} /> : null}
                    <button type="button" className="hoja-foto-quitar" aria-label={`Quitar foto ${f.nombre || ''}`} onClick={() => eliminarFoto(f.key)}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                        <path d="M18 6 6 18" />
                        <path d="m6 6 12 12" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card style={{ padding: 16 }}>
            <Button block onClick={guardar} disabled={!puedeGuardar}>
              {guardando ? 'GUARDANDO…' : 'GUARDAR VALORACIÓN'}
            </Button>
            <div className="hoja-guardar-nota">{nota}</div>
          </Card>
        </div>
      </div>
    </div>
  );
}
