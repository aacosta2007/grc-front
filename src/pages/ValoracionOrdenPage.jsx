import React from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import ValoracionPanel from '../components/valoracion/ValoracionPanel';

// /valoracion/:idOrden — en móvil es una "tarea" (el AppBar pinta ✕ y no hay barra inferior).
// `?editar=1` (desde la Ficha en móvil) abre la hoja precargada en vez de la vista PDF.
export default function ValoracionOrdenPage() {
  const { idOrden } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  return <ValoracionPanel idOrden={idOrden} tarea editar={searchParams.get('editar') === '1'} onBack={() => navigate('/valoracion')} />;
}
