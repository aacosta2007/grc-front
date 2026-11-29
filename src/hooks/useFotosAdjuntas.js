import { useCallback, useEffect, useRef, useState } from 'react';
import { FOTO_MAX_BYTES, FOTO_TIPOS, FOTOS_MAX_CANTIDAD, FOTOS_MAX_TOTAL_BYTES } from '../utils/constants';
import { comprimirImagen } from '../utils/comprimirImagen';

const MB = 1024 * 1024;

// Algunos navegadores dejan file.type vacío: entonces se decide por la extensión.
export const esTipoValido = (file) => (file.type ? FOTO_TIPOS.includes(file.type) : /\.(jpe?g|png)$/i.test(file.name || ''));

// Valida las fotos nuevas contra las ya adjuntas.
//   bytes:    bytes ya ocupados en el envío (fotos adjuntas + lo reservado, p. ej. firmas)
//   cantidad: fotos ya adjuntas en el envío
// Devuelve { aceptados: [File], error: '' | mensaje con las rechazadas }.
export function validarFotos(nuevos, { bytes = 0, cantidad = 0, maxBytes = FOTOS_MAX_TOTAL_BYTES } = {}) {
  const aceptados = [];
  const noImagen = [];
  const muyGrandes = [];
  const exceden = [];
  let sinCupo = 0;
  let total = bytes;
  nuevos.forEach((file) => {
    if (!esTipoValido(file)) noImagen.push(file.name);
    else if (cantidad + aceptados.length >= FOTOS_MAX_CANTIDAD) sinCupo += 1;
    else if (file.size > FOTO_MAX_BYTES) muyGrandes.push(file.name);
    else if (total + file.size > maxBytes) exceden.push(file.name);
    else {
      total += file.size;
      aceptados.push(file);
    }
  });
  const errores = [];
  if (noImagen.length) errores.push(`Solo se admiten fotos JPEG o PNG: ${noImagen.join(', ')}.`);
  if (sinCupo) errores.push(`Máximo ${FOTOS_MAX_CANTIDAD} fotos por envío: ${sinCupo === 1 ? 'se descartó 1' : `se descartaron ${sinCupo}`}.`);
  if (muyGrandes.length) errores.push(`Superan ${FOTO_MAX_BYTES / MB} MB: ${muyGrandes.join(', ')}.`);
  if (exceden.length) errores.push(`Se pasan del máximo de ${Math.round(maxBytes / MB)} MB por envío: ${exceden.join(', ')}.`);
  return { aceptados, error: errores.join(' ') };
}

let secuencia = 0;

// Fotos elegidas para un envío: se comprimen en el navegador (utils/comprimirImagen) y se validan
// (JPEG/PNG, 10 MB c/u, 200 MB y 150 fotos por envío). Preview con object URL, que se libera al
// quitar, limpiar o desmontar.
//   bytesReservados: bytes del envío que no son fotos (p. ej. las firmas del inventario).
// Devuelve { fotos: [{ key, file, url, nombre }], archivos: [File], agregar (async), quitar, limpiar,
//            error, procesando, progreso: { hechas, total } | null, max }.
// Mientras `procesando`, el envío debe quedar deshabilitado: `archivos` todavía no tiene las fotos nuevas.
export default function useFotosAdjuntas({ bytesReservados = 0 } = {}) {
  const [fotos, setFotosEstado] = useState([]);
  const [error, setError] = useState('');
  const [progreso, setProgreso] = useState(null);
  const fotosRef = useRef([]); // copia síncrona para las tareas en cola
  const urlsRef = useRef(new Set());
  const colaRef = useRef(Promise.resolve());
  const montadoRef = useRef(true);

  useEffect(() => {
    montadoRef.current = true;
    const urls = urlsRef.current;
    return () => {
      montadoRef.current = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  const setFotos = (fn) => {
    fotosRef.current = fn(fotosRef.current);
    setFotosEstado(fotosRef.current);
  };

  const liberar = (url) => {
    URL.revokeObjectURL(url);
    urlsRef.current.delete(url);
  };

  const procesar = useCallback(
    async (nuevos) => {
      // Solo se comprimen las fotos de tipo válido que todavía caben en el cupo de 150
      const validos = nuevos.filter(esTipoValido);
      const invalidos = nuevos.filter((f) => !esTipoValido(f));
      const libres = Math.max(0, FOTOS_MAX_CANTIDAD - fotosRef.current.length);
      const aComprimir = validos.slice(0, libres);
      const fueraDeCupo = validos.slice(libres);

      const comprimidos = [];
      if (aComprimir.length) setProgreso({ hechas: 0, total: aComprimir.length });
      for (const file of aComprimir) {
        comprimidos.push(await comprimirImagen(file));
        if (!montadoRef.current) return;
        setProgreso({ hechas: comprimidos.length, total: aComprimir.length });
      }
      setProgreso(null);

      const actuales = fotosRef.current;
      const bytes = actuales.reduce((acc, f) => acc + f.file.size, 0) + bytesReservados;
      const { aceptados, error: msg } = validarFotos([...invalidos, ...comprimidos, ...fueraDeCupo], {
        bytes,
        cantidad: actuales.length,
      });
      setError(msg);
      if (!aceptados.length) return;
      const items = aceptados.map((file) => {
        const url = URL.createObjectURL(file);
        urlsRef.current.add(url);
        secuencia += 1;
        return { key: `${file.name}-${secuencia}`, file, url, nombre: file.name };
      });
      setFotos((prev) => [...prev, ...items]);
    },
    [bytesReservados]
  );

  // Las tandas se procesan en orden, una detrás de otra (las fotos se comprimen de a una por memoria).
  const agregar = useCallback(
    (lista) => {
      const nuevos = Array.from(lista || []);
      if (nuevos.length === 0) return Promise.resolve();
      const tarea = colaRef.current.then(() => procesar(nuevos));
      colaRef.current = tarea.catch(() => {});
      return tarea;
    },
    [procesar]
  );

  const quitar = useCallback((key) => {
    setFotos((prev) => {
      const foto = prev.find((f) => f.key === key);
      if (foto) liberar(foto.url);
      return prev.filter((f) => f.key !== key);
    });
    setError('');
  }, []);

  const limpiar = useCallback(() => {
    setFotos((prev) => {
      prev.forEach((f) => liberar(f.url));
      return [];
    });
    setError('');
  }, []);

  return {
    fotos,
    agregar,
    quitar,
    limpiar,
    archivos: fotos.map((f) => f.file),
    error,
    procesando: progreso !== null,
    progreso,
    max: FOTOS_MAX_CANTIDAD,
  };
}
