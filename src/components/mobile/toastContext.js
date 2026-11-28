import { createContext } from 'react';

// Contexto de los toasts. Lo provee <ToastProvider> (Toast.jsx); se consume con useToast().
export const ToastContext = createContext(null);
