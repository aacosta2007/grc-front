import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import * as ordenService from '../services/ordenService';
import { PlacaSearch, Button, Spinner, Alert } from '../components/ui';
import FichaResumenOrden from '../components/ficha/FichaResumenOrden';
import { fmtPlaca, normalizarPlaca } from '../utils/format';
import '../styles/Ficha.css';

// HU-22 · Buscar una orden de trabajo por placa y ver su resumen antes de abrir la ficha completa.
export default function FichaBuscarPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [placa, setPlaca] = useState('');
  const [buscada, setBuscada] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [orden, setOrden] = useState(null);

  const buscar = useCallback(async (valor) => {
    const p = normalizarPlaca(valor);
    if (!p) return;
    setCargando(true);
    setError('');
    try {
      const res = await ordenService.buscarOrdenPorPlaca(p);
      setOrden(res);
      setBuscada(true);
      setSearchParams({ placa: p }, { replace: true });
    } catch (e) {
      setError(e.message || 'No se pudo buscar la placa.');
      setBuscada(false);
      setOrden(null);
    } finally {
      setCargando(false);
    }
  }, [setSearchParams]);

  useEffect(() => {
    const p = searchParams.get('placa');
    if (p) {
      setPlaca(normalizarPlaca(p));
      buscar(p);
    }
    // Solo se ejecuta al montar: busca automáticamente si la URL trae ?placa=
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="ficha-buscar">
      <PlacaSearch value={placa} onChange={setPlaca} onSearch={() => buscar(placa)} autoFocus />

      {cargando && <Spinner label="BUSCANDO" />}
      {error && <Alert type="error" style={{ marginTop: 16 }}>{error}</Alert>}

      {!cargando && buscada && !orden && (
        <div className="ficha-empty-card">
          <div className="ficha-empty-icon" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </div>
          <div className="ficha-empty-titulo">SIN RESULTADOS</div>
          <div className="ficha-empty-texto">
            No existe una orden de trabajo para {fmtPlaca(placa)}. Verifica la placa o crea una nueva orden.
          </div>
          <Button onClick={() => navigate('/nueva-orden')} style={{ marginTop: 6 }}>
            CREAR NUEVA ORDEN
          </Button>
        </div>
      )}

      {!cargando && !buscada && !error && (
        <div className="ficha-empty-card ficha-empty-card-dashed">
          <div className="ficha-empty-icon" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </div>
          <div className="ficha-empty-titulo">BUSCA UNA PLACA</div>
          <div className="ficha-empty-texto">
            Escribe la placa y presiona BUSCAR. El detalle de la orden —información, reparación, valoración,
            observaciones y fotografías— se muestra solo cuando hay un resultado.
          </div>
        </div>
      )}

      {!cargando && orden && (
        <FichaResumenOrden orden={orden}>
          <Button onClick={() => navigate(`/ficha/${orden.id}`)} className="ficha-resumen-btn">
            VER FICHA COMPLETA →
          </Button>
        </FichaResumenOrden>
      )}
    </div>
  );
}
