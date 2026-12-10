import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as ordenService from '../services/ordenService';
import { Alert, Button, Field, Spinner } from '../components/ui';
import { ActionBar, ProgressSteps } from '../components/mobile';
import { useEsMovil } from '../hooks/useMediaQuery';
import {
  errorCelular,
  errorCorreo,
  errorNombre,
  esCedulaValida,
  fmtCelular,
  fmtDocumento,
  fmtOrden,
  fmtPlaca,
  normalizarCedula,
  normalizarPlaca,
} from '../utils/format';
import '../styles/NuevaOrden.css';

const MARCA_MAX = 20;
const MODELO_MAX = 10;
const ANIO_MIN = 1950;
const anioMax = () => new Date().getFullYear() + 1;
const TOTAL_PASOS = 4;
// Nombres genéricos de cada paso; el del paso actual se sustituye por `pasoTitulo`.
const ETIQUETAS_PASOS = ['Placa del vehículo', 'Quién trae el vehículo', 'Datos faltantes', 'Todo listo'];

// Error de un campo: id para aria-describedby (mismo estilo que el hint de Field en escritorio).
const errorId = (id) => `${id}-error`;
const ariaError = (id, msg) => (msg ? { 'aria-invalid': true, 'aria-describedby': errorId(id) } : {});
function ErrorCampo({ id, msg }) {
  if (!msg) return null;
  return (
    <div id={errorId(id)} className="nueva-orden-error">
      {msg}
    </div>
  );
}

// Solo lo que la persona escribió. Los resultados de las búsquedas viven aparte (cachés por placa y por documento):
// corregir la placa o el documento no borra lo ya escrito.
const ESTADO_INICIAL = {
  placa: '',
  documento: '',
  clienteNombre: '',
  clienteCelular: '',
  clienteCorreo: '',
  vehMarca: '',
  vehModelo: '',
  vehAnio: '',
  vehColor: '',
  vehVin: '',
};

export default function NuevaOrdenPage() {
  const navigate = useNavigate();
  const esMovil = useEsMovil();
  const [s, setS] = useState(ESTADO_INICIAL);
  const [placaCache, setPlacaCache] = useState({}); // placa → { vehiculo, cliente } | null (no registrada)
  const [docCache, setDocCache] = useState({}); // documento → cliente | null (no registrado)
  const [ordenesCache, setOrdenesCache] = useState({}); // placa → órdenes de esa placa
  const [trae, setTrae] = useState({}); // placa → 'si' | 'no' (la respuesta se recuerda por placa)
  const [error, setError] = useState(null);
  const [camposError, setCamposError] = useState({});
  const [creando, setCreando] = useState(false);
  const [ordenCreada, setOrdenCreada] = useState(null);
  const pidiendoPlaca = useRef(new Set());
  const pidiendoDoc = useRef(new Set());

  const set = (patch) => setS((prev) => ({ ...prev, ...patch }));
  // Mensaje de validación del backend para un campo (claves como "cliente.documento").
  const errCampo = (k) => camposError[k] || '';

  const placaLimpia = s.placa;
  const placaCompleta = placaLimpia.length === 6;
  const vehiculoBuscado = placaCompleta && placaLimpia in placaCache;
  const vehiculoInfo = vehiculoBuscado ? placaCache[placaLimpia] : null;
  const buscandoVehiculo = placaCompleta && !vehiculoBuscado && !error;
  const vehiculoConocido = vehiculoBuscado && !!vehiculoInfo;
  const vehiculoEsNuevo = vehiculoBuscado && !vehiculoInfo;
  const clienteVinculado = vehiculoConocido ? vehiculoInfo.cliente : null;
  const traeVehiculo = placaCompleta ? trae[placaLimpia] || null : null;
  const ordenesPlaca = placaCompleta ? ordenesCache[placaLimpia] : null;
  const ordenesActivas = (ordenesPlaca || []).filter((o) => o.estado === 'ACTIVA' && !o.fechaEntregaReal);

  const pideDocumento = (vehiculoConocido && traeVehiculo === 'no') || vehiculoEsNuevo;
  const documentoLimpio = s.documento;
  const documentoCompleto = esCedulaValida(documentoLimpio);
  const clienteBuscado = documentoCompleto && documentoLimpio in docCache;
  const clienteEncontrado = clienteBuscado ? docCache[documentoLimpio] : null;
  const buscandoCliente = pideDocumento && documentoCompleto && !clienteBuscado;
  const clienteConocido = clienteBuscado && !!clienteEncontrado;
  const pideCliente = pideDocumento && documentoCompleto && clienteBuscado && !clienteConocido;
  const pideVehiculo = vehiculoEsNuevo && documentoCompleto;

  // Desactivados: la orden no se puede crear hasta reactivarlos (el backend responde 409)
  const vehiculoInactivo = vehiculoConocido && vehiculoInfo.vehiculo.activo === false;
  const clienteDestino = vehiculoConocido && traeVehiculo === 'si' ? clienteVinculado : clienteConocido ? clienteEncontrado : null;
  const clienteInactivo = !!clienteDestino && clienteDestino.activo === false;

  // ── Búsqueda de vehículo por placa (con caché: una placa ya buscada no se vuelve a pedir) ──
  useEffect(() => {
    if (!placaCompleta || placaLimpia in placaCache || pidiendoPlaca.current.has(placaLimpia)) return;
    pidiendoPlaca.current.add(placaLimpia);
    ordenService
      .buscarVehiculoPorPlaca(placaLimpia)
      .then((res) => setPlacaCache((c) => ({ ...c, [placaLimpia]: res })))
      .catch((err) => setError(err.message))
      .finally(() => pidiendoPlaca.current.delete(placaLimpia));
  }, [placaLimpia, placaCompleta, placaCache]);

  // ── Órdenes de la placa (aviso de órdenes activas); un fallo solo omite el aviso ──
  useEffect(() => {
    if (!vehiculoConocido || placaLimpia in ordenesCache) return;
    let vigente = true;
    Promise.resolve()
      .then(() => ordenService.getOrdenesDePlaca(placaLimpia))
      .then((lista) => vigente && setOrdenesCache((c) => ({ ...c, [placaLimpia]: lista || [] })))
      .catch(() => vigente && setOrdenesCache((c) => ({ ...c, [placaLimpia]: [] })));
    return () => {
      vigente = false;
    };
  }, [vehiculoConocido, placaLimpia, ordenesCache]);

  // ── Búsqueda de cliente por documento (debounce 500 ms, con caché) ──
  useEffect(() => {
    if (!pideDocumento || !documentoCompleto || documentoLimpio in docCache) return undefined;
    const doc = documentoLimpio;
    const t = setTimeout(() => buscarCliente(doc), 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentoLimpio, pideDocumento, documentoCompleto, docCache]);

  function buscarCliente(doc) {
    if (doc in docCache || pidiendoDoc.current.has(doc)) return;
    pidiendoDoc.current.add(doc);
    ordenService
      .buscarClientePorDocumento(doc)
      .then((res) => setDocCache((c) => ({ ...c, [doc]: res })))
      .catch((err) => setError(err.message))
      .finally(() => pidiendoDoc.current.delete(doc));
  }

  const handlePlacaChange = (v) => {
    setError(null);
    setCamposError({});
    set({ placa: normalizarPlaca(v) });
  };

  const handleDocumentoChange = (v) => {
    setError(null);
    set({ documento: normalizarCedula(v) });
  };

  const handleDocumentoBlur = () => {
    if (documentoCompleto) buscarCliente(documentoLimpio);
  };

  // Validación en vivo (mismas reglas que el backend)
  const vNombre = errorNombre(s.clienteNombre);
  const vCelular = errorCelular(s.clienteCelular);
  const vCorreo = errorCorreo(s.clienteCorreo);
  const clienteNuevoValido =
    !pideCliente || (s.clienteNombre.trim() && !vNombre && s.clienteCelular.trim() && !vCelular && !vCorreo);

  const anioNum = s.vehAnio.trim() ? Number(s.vehAnio) : null;
  const anioValido = anioNum === null || (Number.isInteger(anioNum) && anioNum >= ANIO_MIN && anioNum <= anioMax());
  const vehiculoNuevoValido =
    !pideVehiculo || (s.vehMarca.trim() && s.vehModelo.trim() && s.vehColor.trim() && anioValido);

  const listoCrear = !!(
    !buscandoVehiculo &&
    !buscandoCliente &&
    !vehiculoInactivo &&
    !clienteInactivo &&
    ((vehiculoConocido && traeVehiculo === 'si' && clienteVinculado) ||
      (pideDocumento &&
        documentoCompleto &&
        (clienteConocido || pideCliente) &&
        clienteNuevoValido &&
        (!pideVehiculo || vehiculoNuevoValido)))
  );

  let paso = 1;
  let pasoTitulo = 'Placa del vehículo';
  let pasoAyuda = 'Escribe la placa completa (6 caracteres); la búsqueda se dispara sola.';
  if (buscandoVehiculo) {
    pasoAyuda = 'Buscando el vehículo en el sistema…';
  } else if (vehiculoConocido && traeVehiculo === null) {
    paso = 2;
    pasoTitulo = 'Confirmar quién trae el vehículo';
    pasoAyuda = 'El vehículo ya existe en el sistema. Confirma si el propietario registrado es quien lo trae.';
  } else if (pideDocumento && !documentoCompleto) {
    paso = 2;
    pasoTitulo = 'Documento de quien trae el vehículo';
    pasoAyuda = 'Escribe la cédula (6 a 10 dígitos); al completarla se busca el cliente automáticamente.';
  } else if (listoCrear) {
    paso = 4;
    pasoTitulo = 'Todo listo';
    pasoAyuda = 'Revisa los datos y crea la orden.';
  } else if (pideDocumento && documentoCompleto) {
    paso = 3;
    pasoTitulo = clienteConocido ? 'Datos del vehículo nuevo' : 'Registrar cliente y vehículo';
    pasoAyuda = 'Solo se piden los campos que el sistema todavía no tiene.';
  }

  let docEstado = '';
  if (buscandoCliente) docEstado = 'BUSCANDO…';
  else if (!documentoCompleto) docEstado = 'Escribe el documento completo para buscar.';
  else if (clienteConocido) docEstado = `Cliente encontrado: ${clienteEncontrado.nombre}`;
  else if (clienteBuscado) docEstado = 'Documento no registrado · se creará el cliente.';

  const footerNota = listoCrear
    ? 'Se generará el número de orden y quedará en estado ACTIVA.'
    : 'Completa los pasos anteriores para habilitar la creación.';

  const resetTodo = () => {
    setS(ESTADO_INICIAL);
    setPlacaCache({});
    setDocCache({});
    setOrdenesCache({});
    setTrae({});
    setError(null);
    setCamposError({});
    setOrdenCreada(null);
  };

  const crear = async () => {
    if (!listoCrear || creando) return;
    setError(null);
    setCamposError({});
    setCreando(true);
    try {
      const payload = { placa: placaLimpia };
      if (vehiculoConocido && traeVehiculo === 'si') {
        payload.idCliente = clienteVinculado.id;
      } else if (clienteConocido) {
        payload.idCliente = clienteEncontrado.id;
      } else {
        payload.cliente = {
          documento: documentoLimpio,
          nombre: s.clienteNombre.trim(),
          celular: s.clienteCelular.trim(),
          correo: s.clienteCorreo.trim() || undefined,
        };
      }
      if (pideVehiculo) {
        payload.vehiculo = {
          marca: s.vehMarca.trim(),
          modelo: s.vehModelo.trim(),
          color: s.vehColor.trim(),
          anio: anioNum || undefined,
          vin: s.vehVin.trim() || undefined,
        };
      }
      const orden = await ordenService.crearOrden(payload);
      setOrdenCreada(orden);
    } catch (err) {
      setError(err.message);
      setCamposError(err.campos || {});
    } finally {
      setCreando(false);
    }
  };

  // Mensajes de error por campo (validación local o del backend), debajo de cada input.
  const errPlaca = errCampo('placa');
  const errDoc = errCampo('cliente.documento');
  const errNombre = vNombre || errCampo('cliente.nombreCompleto');
  const errCelular = vCelular || errCampo('cliente.celular');
  const errCorreo = vCorreo || errCampo('cliente.correo');
  const errMarca = errCampo('vehiculo.marca');
  const errModelo = errCampo('vehiculo.modelo');
  const errAnio = !anioValido ? `Debe estar entre ${ANIO_MIN} y ${anioMax()}.` : errCampo('vehiculo.anio');
  const errColor = errCampo('vehiculo.color');
  const errVin = errCampo('vehiculo.vin');

  // El documento se describe por su estado de búsqueda y, si lo hay, por su error.
  const docDescribe = [docEstado ? 'nv-doc-estado' : '', errDoc ? errorId('nv-doc') : ''].filter(Boolean).join(' ');

  const hayDatosCliente = !!(s.clienteNombre || s.clienteCelular || s.clienteCorreo);
  const hayDatosVehiculo = !!(s.vehMarca || s.vehModelo || s.vehAnio || s.vehColor || s.vehVin);
  const hayEscritoDespuesDePlaca = !!s.documento || hayDatosCliente || hayDatosVehiculo;

  // Resumen en vivo (escritorio: a la derecha; móvil: solo en el paso 4)
  const resumenCliente = clienteDestino
    ? { nombre: clienteDestino.nombre, doc: clienteDestino.documento, cel: clienteDestino.celular }
    : { nombre: s.clienteNombre.trim(), doc: documentoLimpio, cel: s.clienteCelular };
  const resumenVeh = vehiculoConocido
    ? [vehiculoInfo.vehiculo.marca, vehiculoInfo.vehiculo.modelo, vehiculoInfo.vehiculo.color].filter(Boolean).join(' · ')
    : [s.vehMarca, s.vehModelo, s.vehAnio, s.vehColor].filter(Boolean).join(' · ');
  const filaResumen = (k, v) => (
    <div className="nueva-orden-resumen-fila">
      <span className="nueva-orden-resumen-k grc-mono">{k}</span>
      <span className={`nueva-orden-resumen-v${v ? '' : ' is-vacio'}`}>{v || '—'}</span>
    </div>
  );
  const resumen = (
    <aside className="grc-card nueva-orden-resumen" aria-label="Resumen de la orden">
      <div className="grc-mono nueva-orden-bloque-titulo">RESUMEN DE LA ORDEN</div>
      {filaResumen('PLACA', placaLimpia ? fmtPlaca(placaLimpia) : '')}
      {filaResumen('VEHÍCULO', resumenVeh)}
      {filaResumen('CLIENTE', resumenCliente.nombre)}
      {filaResumen('DOCUMENTO', resumenCliente.doc ? `CC ${fmtDocumento(resumenCliente.doc)}` : '')}
      {filaResumen('CELULAR', resumenCliente.cel ? fmtCelular(resumenCliente.cel) : '')}
      {filaResumen('ESTADO', 'Se crea ACTIVA')}
    </aside>
  );

  const etiquetasPasos = ETIQUETAS_PASOS.map((e, i) => (i === paso - 1 ? pasoTitulo : e));

  if (ordenCreada) {
    return (
      <div className="nueva-orden-page">
        <div className="grc-card nueva-orden-exito">
          <div className="grc-mono" style={{ color: 'var(--green)' }}>
            ORDEN CREADA
          </div>
          <div className="nueva-orden-exito-titulo">Orden {fmtOrden(ordenCreada.id)} creada · estado ACTIVA</div>
          <p className="nueva-orden-exito-nota">
            Las fechas de ingreso a cotizar, ingreso al taller y días estimados se marcan después desde la
            pestaña Reparación.
          </p>
          <div className="nueva-orden-exito-acciones">
            <Button className="nueva-orden-exito-principal" onClick={() => navigate(`/ficha/${ordenCreada.id}?tab=rep`)}>
              VER FICHA
            </Button>
            <Button variant="outline" onClick={resetTodo}>
              CREAR OTRA
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const botonCrear = (
    <Button
      className="nueva-orden-crear"
      onClick={crear}
      disabled={!listoCrear || creando}
      aria-describedby={esMovil ? 'nv-crear-nota' : undefined}
    >
      {creando ? 'CREANDO…' : 'CREAR ORDEN'}
    </Button>
  );

  return (
    <div className="nueva-orden-page nueva-orden-con-resumen">
      <div className="grc-card nueva-orden-card">
        {esMovil && (
          <div className="nueva-orden-progreso">
            <ProgressSteps pasoActual={paso} total={TOTAL_PASOS} etiquetas={etiquetasPasos} />
          </div>
        )}
        <div className="grc-mono nueva-orden-paso" style={{ color: 'var(--accent)' }} aria-hidden={esMovil || undefined}>
          PASO {paso} DE {TOTAL_PASOS}
        </div>
        <div className="nueva-orden-titulo">{pasoTitulo}</div>
        <div className="nueva-orden-ayuda">{pasoAyuda}</div>

        <Field label="PLACA DEL VEHÍCULO" htmlFor="nv-placa" style={{ marginTop: 18 }}>
          <input
            id="nv-placa"
            className="nueva-orden-placa-input"
            value={s.placa}
            onChange={(e) => handlePlacaChange(e.target.value)}
            placeholder="ABC123"
            autoFocus
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={6}
            {...ariaError('nv-placa', errPlaca)}
          />
          <ErrorCampo id="nv-placa" msg={errPlaca} />
          {!placaCompleta && hayEscritoDespuesDePlaca && (
            <div className="nueva-orden-conserva grc-mono" role="status">
              CORRIGIENDO LA PLACA · LO QUE YA ESCRIBISTE SE CONSERVA
            </div>
          )}
        </Field>

        {buscandoVehiculo && <Spinner label="BUSCANDO…" />}

        {vehiculoConocido && (
          <div className="nueva-orden-encontrado">
            <div className="grc-mono" style={{ color: 'var(--accent)' }}>
              VEHÍCULO ENCONTRADO EN EL SISTEMA
            </div>
            <div className="nueva-orden-encontrado-vehiculo">
              {vehiculoInfo.vehiculo.marca} {vehiculoInfo.vehiculo.modelo}
              {vehiculoInfo.vehiculo.anio ? ` · ${vehiculoInfo.vehiculo.anio}` : ''}
              {vehiculoInfo.vehiculo.color ? ` · ${vehiculoInfo.vehiculo.color}` : ''}
            </div>
            <div className="nueva-orden-encontrado-cliente">
              Propietario: {clienteVinculado ? clienteVinculado.nombre : 'Sin cliente vinculado'}
              {clienteVinculado ? ` · CC ${clienteVinculado.documento}` : ''}
            </div>
            <div className="nueva-orden-pregunta" id="nv-pregunta">
              ¿Es quien trae el vehículo?
            </div>
            <div className="nueva-orden-si-no" role="group" aria-labelledby="nv-pregunta">
              <button
                type="button"
                className={`nueva-orden-toggle ${traeVehiculo === 'si' ? 'is-active' : ''}`}
                aria-pressed={traeVehiculo === 'si'}
                onClick={() => setTrae((t) => ({ ...t, [placaLimpia]: 'si' }))}
              >
                SÍ
              </button>
              <button
                type="button"
                className={`nueva-orden-toggle ${traeVehiculo === 'no' ? 'is-active' : ''}`}
                aria-pressed={traeVehiculo === 'no'}
                onClick={() => setTrae((t) => ({ ...t, [placaLimpia]: 'no' }))}
              >
                NO
              </button>
            </div>
          </div>
        )}

        {vehiculoInactivo && (
          <Alert type="error" style={{ marginTop: 12 }}>
            Este vehículo está desactivado: no se puede crear una orden hasta reactivarlo en el catálogo de vehículos.
          </Alert>
        )}
        {clienteInactivo && (
          <Alert type="error" style={{ marginTop: 12 }}>
            El cliente {clienteDestino.nombre} está desactivado: no se puede crear una orden hasta reactivarlo.
          </Alert>
        )}
        {ordenesActivas.length > 0 && (
          <div className="nueva-orden-aviso-activas" role="note">
            Esta placa ya tiene {ordenesActivas.length === 1 ? 'una orden activa' : `${ordenesActivas.length} órdenes activas`}:{' '}
            {ordenesActivas.map((o) => fmtOrden(o.id)).join(', ')}. Puedes crear otra si es un siniestro distinto.
          </div>
        )}

        {vehiculoEsNuevo && (
          <div className="nueva-orden-placa-nueva grc-mono">PLACA NO REGISTRADA · SE CREARÁ EL VEHÍCULO</div>
        )}

        {pideDocumento && (
          <Field label="DOCUMENTO DE QUIEN TRAE EL VEHÍCULO" htmlFor="nv-doc" style={{ marginTop: 16 }}>
            <input
              id="nv-doc"
              className="nueva-orden-doc-input"
              value={s.documento}
              onChange={(e) => handleDocumentoChange(e.target.value)}
              onBlur={handleDocumentoBlur}
              placeholder="1032456789"
              inputMode="numeric"
              autoComplete="off"
              aria-invalid={errDoc ? true : undefined}
              aria-describedby={docDescribe || undefined}
            />
            {docEstado && (
              <div id="nv-doc-estado" className="nueva-orden-doc-estado" aria-live="polite">
                {docEstado}
              </div>
            )}
            {!documentoCompleto && s.documento && hayDatosCliente && (
              <div className="nueva-orden-conserva grc-mono" role="status">
                CORRIGIENDO EL DOCUMENTO · LO QUE YA ESCRIBISTE SE CONSERVA
              </div>
            )}
            <ErrorCampo id="nv-doc" msg={errDoc} />
          </Field>
        )}

        {pideCliente && (
          <div className="nueva-orden-bloque">
            <div className="nueva-orden-bloque-titulo grc-mono">DATOS DEL CLIENTE NUEVO</div>
            <div className="nueva-orden-grid">
              <Field label="NOMBRE COMPLETO" htmlFor="nv-cli-nombre">
                <input
                  id="nv-cli-nombre"
                  value={s.clienteNombre}
                  onChange={(e) => set({ clienteNombre: e.target.value })}
                  placeholder="Diana Carolina Rojas"
                  autoComplete="name"
                  {...ariaError('nv-cli-nombre', errNombre)}
                />
                <ErrorCampo id="nv-cli-nombre" msg={errNombre} />
              </Field>
              <Field label="CELULAR" htmlFor="nv-cli-celular">
                <input
                  id="nv-cli-celular"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={s.clienteCelular}
                  onChange={(e) => set({ clienteCelular: e.target.value })}
                  placeholder="310 445 2210"
                  {...ariaError('nv-cli-celular', errCelular)}
                />
                {!errCelular && s.clienteCelular.replace(/\D/g, '').length >= 10 && (
                  <div className="nueva-orden-nota-ok">Se guardará como {fmtCelular(s.clienteCelular)}</div>
                )}
                <ErrorCampo id="nv-cli-celular" msg={errCelular} />
              </Field>
              <Field label="CORREO (OPCIONAL)" htmlFor="nv-cli-correo">
                <input
                  id="nv-cli-correo"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={s.clienteCorreo}
                  onChange={(e) => set({ clienteCorreo: e.target.value })}
                  placeholder="diana@correo.com"
                  {...ariaError('nv-cli-correo', errCorreo)}
                />
                <ErrorCampo id="nv-cli-correo" msg={errCorreo} />
              </Field>
            </div>
          </div>
        )}

        {pideVehiculo && (
          <div className="nueva-orden-bloque">
            <div className="nueva-orden-bloque-titulo grc-mono">DATOS DEL VEHÍCULO NUEVO</div>
            <div className="nueva-orden-grid nueva-orden-grid-veh">
              <Field label="MARCA" htmlFor="nv-veh-marca">
                <input
                  id="nv-veh-marca"
                  value={s.vehMarca}
                  onChange={(e) => set({ vehMarca: e.target.value.slice(0, MARCA_MAX) })}
                  maxLength={MARCA_MAX}
                  placeholder="Chevrolet"
                  {...ariaError('nv-veh-marca', errMarca)}
                />
                <div className="nueva-orden-contador grc-mono">{s.vehMarca.length}/{MARCA_MAX}</div>
                <ErrorCampo id="nv-veh-marca" msg={errMarca} />
              </Field>
              <Field label="MODELO" htmlFor="nv-veh-modelo">
                <input
                  id="nv-veh-modelo"
                  value={s.vehModelo}
                  onChange={(e) => set({ vehModelo: e.target.value.slice(0, MODELO_MAX) })}
                  maxLength={MODELO_MAX}
                  placeholder="Onix"
                  {...ariaError('nv-veh-modelo', errModelo)}
                />
                <div className="nueva-orden-contador grc-mono">{s.vehModelo.length}/{MODELO_MAX}</div>
                <ErrorCampo id="nv-veh-modelo" msg={errModelo} />
              </Field>
              <Field label="AÑO (OPCIONAL)" htmlFor="nv-veh-anio">
                <input
                  id="nv-veh-anio"
                  value={s.vehAnio}
                  onChange={(e) => set({ vehAnio: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                  placeholder="2021"
                  inputMode="numeric"
                  {...ariaError('nv-veh-anio', errAnio)}
                />
                <ErrorCampo id="nv-veh-anio" msg={errAnio} />
              </Field>
              <Field label="COLOR" htmlFor="nv-veh-color">
                <input
                  id="nv-veh-color"
                  value={s.vehColor}
                  onChange={(e) => set({ vehColor: e.target.value })}
                  placeholder="Gris acero"
                  {...ariaError('nv-veh-color', errColor)}
                />
                <ErrorCampo id="nv-veh-color" msg={errColor} />
              </Field>
              <Field label="VIN (OPCIONAL)" htmlFor="nv-veh-vin">
                <input
                  id="nv-veh-vin"
                  value={s.vehVin}
                  onChange={(e) => set({ vehVin: e.target.value.toUpperCase() })}
                  placeholder="9BGKS48T0MG..."
                  autoCapitalize="characters"
                  spellCheck={false}
                  {...ariaError('nv-veh-vin', errVin)}
                />
                <ErrorCampo id="nv-veh-vin" msg={errVin} />
              </Field>
            </div>
          </div>
        )}

        {!esMovil && (
          <div className="nueva-orden-footer">
            {botonCrear}
            <div className="nueva-orden-footer-nota">{footerNota}</div>
          </div>
        )}

        {error && (
          <Alert type="error" style={{ marginTop: 14 }}>
            {error}
          </Alert>
        )}
      </div>

      {(!esMovil || paso === 4) && resumen}

      {/* Móvil: pantalla de tarea (sin barra inferior), la acción queda fija al borde */}
      {esMovil && (
        <ActionBar sobreNav={false} className="nueva-orden-action-bar">
          <div className="nueva-orden-action">
            <div id="nv-crear-nota" className="nueva-orden-action-nota">
              {footerNota}
            </div>
            {botonCrear}
          </div>
        </ActionBar>
      )}
    </div>
  );
}
