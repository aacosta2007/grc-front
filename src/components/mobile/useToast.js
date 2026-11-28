import { useContext } from 'react';
import { ToastContext } from './toastContext';

const SIN_PROVIDER = { mostrar: () => null, ocultar: () => {} };

// { mostrar(mensaje, { tipo: 'exito' | 'error' | 'info', duracion = 3000 }), ocultar() }
// Fuera de <ToastProvider> no hace nada (no rompe páginas ni tests que no lo monten).
export default function useToast() {
  return useContext(ToastContext) || SIN_PROVIDER;
}
