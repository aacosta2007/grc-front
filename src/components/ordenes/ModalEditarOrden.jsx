// Editar una orden (HU-31/32): el vehículo está bloqueado; se puede cambiar quién trae el vehículo
// (buscando su documento o creando el cliente) o editar los datos del cliente actual.
import React, { useEffect, useRef, useState } from 'react';
import * as ordenService from '../../services/ordenService';
import * as clienteService from '../../services/clienteService';
import { Alert, Button } from '../ui';
import { BottomSheet } from '../mobile';
import {
  errorCelular,
  errorCorreo,
  errorNombre,
  esCedulaValida,
  fmtCelular,
  fmtDocumento,
  fmtPlaca,
  normalizarCedula,
} from '../../utils/format';
import '../../styles/Ordenes.css';

function CampoTexto({ id, etiqueta, valor, onChange, error, nota, ...props }) {
  const ids = [error ? `${id}-error` : '', nota ? `${id}-nota` : ''].filter(Boolean).join(' ');
  return (
    <div className="ord-campo">
      <label htmlFor={id}>{etiqueta}</label>
      <input
        id={id}
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={ids || undefined}
        {...props}
      />
      {error && (
        <div id={`${id}-error`} className="ord-error-campo">
          {error}
        </div>
      )}
      {nota && (
        <div id={`${id}-nota`} className="ord-nota-ok">
          {nota}
        </div>
      )}
    </div>
  );
}

export default function ModalEditarOrden({ orden, onClose, onHecho }) {
  const [modo, setModo] = useState('inicio'); // inicio | cambiar | datos
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const vehiculo = orden.vehiculo || {};
  const cliente = orden.cliente || {};

  // ── Cambiar cliente ──
  const [doc, setDoc] = useState('');
  const [busqueda, setBusqueda] = useState({ doc: '', estado: 'idle', cliente: null }); // idle | buscando | listo
  const [nNombre, setNNombre] = useState('');
  const [nCel, setNCel] = useState('');
  const [nCorreo, setNCorreo] = useState('');
  const cache = useRef({});

  useEffect(() => {
    if (modo !== 'cambiar' || !esCedulaValida(doc)) return undefined;
    if (cache.current[doc] !== undefined) {
      setBusqueda({ doc, estado: 'listo', cliente: cache.current[doc] });
      return undefined;
    }
    let vigente = true;
    setBusqueda({ doc, estado: 'buscando', cliente: null });
    const t = setTimeout(() => {
      ordenService
        .buscarClientePorDocumento(doc)
        .then((c) => {
          cache.current[doc] = c;
          if (vigente) setBusqueda({ doc, estado: 'listo', cliente: c });
        })
        .catch((e) => {
          if (vigente) {
            setBusqueda({ doc, estado: 'idle', cliente: null });
            setError(e.message || 'No se pudo buscar el cliente.');
          }
        });
    }, 450);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [doc, modo]);

  const resultado = esCedulaValida(doc) && busqueda.doc === doc ? busqueda : { estado: 'idle', cliente: null };
  const encontrado = resultado.estado === 'listo' ? resultado.cliente : null;
  const esNuevo = resultado.estado === 'listo' && !resultado.cliente;
  const mismo = !!encontrado && encontrado.id === cliente.id;
  const inactivo = !!encontrado && encontrado.activo === false;
  const eN = errorNombre(nNombre);
  const eC = errorCelular(nCel);
  const eM = errorCorreo(nCorreo);
  const okCambiar =
    resultado.estado === 'listo' &&
    ((!!encontrado && !mismo && !inactivo) || (esNuevo && !!nNombre.trim() && !eN && !!nCel.trim() && !eC && !eM));

  // ── Editar datos del cliente ──
  const [eNombre, setENombre] = useState(cliente.nombre || '');
  const [eCel, setECel] = useState(fmtCelular(cliente.celular) || cliente.celular || '');
  const [eCorreo, setECorreo] = useState(cliente.correo || '');
  const dN = errorNombre(eNombre);
  const dC = errorCelular(eCel);
  const dM = errorCorreo(eCorreo);
  const okDatos = !!eNombre.trim() && !dN && !!eCel.trim() && !dC && !dM;

  const volver = () => {
    setModo('inicio');
    setError('');
  };

  const guardar = async () => {
    if (guardando) return;
    setGuardando(true);
    setError('');
    try {
      if (modo === 'cambiar' && okCambiar) {
        let destino = encontrado;
        if (esNuevo) {
          destino = await clienteService.crearCliente({ documento: doc, nombre: nNombre, celular: nCel, correo: nCorreo });
        }
        const actualizada = await ordenService.cambiarClienteOrden(orden.id, { idVehiculo: vehiculo.id, idCliente: destino.id });
        onHecho(`OT ${orden.id}: ahora la trae ${destino.nombre}.`, { tono: 'exito', orden: actualizada });
      } else if (modo === 'datos' && okDatos) {
        await clienteService.actualizarCliente(cliente.id, { nombre: eNombre, celular: eCel, correo: eCorreo });
        onHecho(`Datos de ${eNombre.trim()} actualizados en todas sus órdenes.`, { tono: 'exito' });
      } else {
        setGuardando(false);
      }
    } catch (e) {
      setError(e.message || 'No se pudo guardar el cambio.');
      setGuardando(false);
    }
  };

  const pie =
    modo === 'inicio' ? (
      <Button variant="outline" onClick={onClose}>
        CERRAR
      </Button>
    ) : (
      <>
        <Button variant="outline" onClick={volver} disabled={guardando}>
          VOLVER
        </Button>
        <Button onClick={guardar} disabled={guardando || (modo === 'cambiar' ? !okCambiar : !okDatos)}>
          {guardando ? 'GUARDANDO…' : 'GUARDAR CAMBIOS'}
        </Button>
      </>
    );

  return (
    <BottomSheet
      open
      onClose={guardando ? undefined : onClose}
      title={`Editar orden · OT ${orden.id}`}
      subtitle={`${fmtPlaca(orden.placa)} · ${vehiculo.marca || ''} ${vehiculo.modelo || ''}`.trim()}
      labelledBy="ord-editar-titulo"
      width={520}
      footer={pie}
    >
      <div className="ord-modal-cuerpo">
        <div className="ord-etiqueta">VEHÍCULO DE LA ORDEN</div>
        <div className="ord-bloqueado">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <div>
            <div className="ord-bloqueado-titulo">
              {fmtPlaca(orden.placa)} · {vehiculo.marca} {vehiculo.modelo}
              {vehiculo.color ? ` · ${vehiculo.color}` : ''}
            </div>
            <div className="ord-bloqueado-nota">El vehículo de una orden no se puede cambiar. Si el vehículo es otro, crea una orden nueva.</div>
          </div>
        </div>

        <div className="ord-etiqueta">QUIÉN TRAE EL VEHÍCULO</div>
        <div className="ord-cliente-actual">
          <div className="ord-cliente-nombre">{cliente.nombre}</div>
          <div className="grc-mono">
            CC {fmtDocumento(cliente.documento)} · {fmtCelular(cliente.celular)}
          </div>
          {modo === 'inicio' && (
            <div className="ord-acciones-fila">
              <Button variant="outline" size="sm" onClick={() => setModo('cambiar')}>
                CAMBIAR CLIENTE
              </Button>
              <Button variant="outline" size="sm" onClick={() => setModo('datos')}>
                EDITAR SUS DATOS
              </Button>
            </div>
          )}
        </div>

        {modo === 'cambiar' && (
          <div className="ord-seccion">
            <div className="ord-campo">
              <label htmlFor="ord-ed-doc">DOCUMENTO DEL NUEVO CLIENTE</label>
              <input
                id="ord-ed-doc"
                value={doc}
                inputMode="numeric"
                autoComplete="off"
                placeholder="1032456789"
                aria-describedby="ord-ed-doc-estado"
                onChange={(e) => {
                  setDoc(normalizarCedula(e.target.value));
                  setError('');
                }}
              />
              <div id="ord-ed-doc-estado" className="ord-ayuda" aria-live="polite">
                {resultado.estado === 'buscando'
                  ? 'BUSCANDO…'
                  : encontrado
                  ? `Cliente encontrado: ${encontrado.nombre}`
                  : esNuevo
                  ? 'Documento no registrado · se creará el cliente.'
                  : 'Escribe la cédula (6 a 10 dígitos); se busca sola.'}
              </div>
            </div>
            {encontrado && (
              <div className="ord-encontrado">
                <div className="ord-etiqueta">CLIENTE ENCONTRADO</div>
                <div>
                  {encontrado.nombre} · {fmtCelular(encontrado.celular)}
                </div>
                {(inactivo || mismo) && (
                  <div className="ord-error-campo">{inactivo ? 'Este cliente está desactivado: no se puede asignar.' : 'Ya es el cliente de esta orden.'}</div>
                )}
              </div>
            )}
            {esNuevo && (
              <>
                <CampoTexto id="ord-ed-n-nombre" etiqueta="NOMBRE COMPLETO" valor={nNombre} onChange={setNNombre} error={eN} placeholder="Diana Carolina Rojas" autoComplete="off" />
                <CampoTexto
                  id="ord-ed-n-cel"
                  etiqueta="CELULAR"
                  valor={nCel}
                  onChange={setNCel}
                  error={eC}
                  nota={nCel && !eC && nCel.replace(/\D/g, '').length >= 10 ? `Se guardará como ${fmtCelular(nCel)}` : ''}
                  placeholder="310 445 2210"
                  type="tel"
                  inputMode="tel"
                />
                <CampoTexto id="ord-ed-n-correo" etiqueta="CORREO (OPCIONAL)" valor={nCorreo} onChange={setNCorreo} error={eM} placeholder="diana@correo.com" type="email" inputMode="email" />
              </>
            )}
          </div>
        )}

        {modo === 'datos' && (
          <div className="ord-seccion">
            <div className="ord-aviso ord-aviso-naranja">
              Este cambio aplica a todas las órdenes de {cliente.nombre}, no solo a la OT {orden.id}.
            </div>
            <CampoTexto id="ord-ed-nombre" etiqueta="NOMBRE COMPLETO" valor={eNombre} onChange={setENombre} error={dN} autoComplete="off" />
            <div className="ord-campo">
              <label htmlFor="ord-ed-documento">DOCUMENTO</label>
              <input id="ord-ed-documento" value={fmtDocumento(cliente.documento)} readOnly aria-describedby="ord-ed-documento-nota" />
              <div id="ord-ed-documento-nota" className="ord-ayuda">
                El documento no se puede cambiar desde aquí.
              </div>
            </div>
            <CampoTexto
              id="ord-ed-cel"
              etiqueta="CELULAR"
              valor={eCel}
              onChange={setECel}
              error={dC}
              nota={eCel && !dC && eCel.replace(/\D/g, '').length >= 10 ? `Se guardará como ${fmtCelular(eCel)}` : ''}
              type="tel"
              inputMode="tel"
            />
            <CampoTexto id="ord-ed-correo" etiqueta="CORREO (OPCIONAL)" valor={eCorreo} onChange={setECorreo} error={dM} type="email" inputMode="email" />
          </div>
        )}

        {error && <Alert type="error">{error}</Alert>}
      </div>
    </BottomSheet>
  );
}
