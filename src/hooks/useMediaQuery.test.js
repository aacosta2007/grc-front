import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import useMediaQuery, { MQ_MOVIL, useEsMovil } from './useMediaQuery';

// matchMedia falso: `cumple` decide el resultado y `disparar` simula el cambio de tamaño
const instalarMatchMedia = (cumple) => {
  const oyentes = new Set();
  const estado = { cumple };
  window.matchMedia = vi.fn((query) => ({
    media: query,
    get matches() {
      return estado.cumple(query);
    },
    addEventListener: (_tipo, fn) => oyentes.add(fn),
    removeEventListener: (_tipo, fn) => oyentes.delete(fn),
  }));
  return {
    oyentes,
    disparar(nuevo) {
      estado.cumple = nuevo;
      oyentes.forEach((fn) => fn());
    },
  };
};

const original = window.matchMedia;
afterEach(() => {
  window.matchMedia = original;
});

describe('useMediaQuery', () => {
  it('devuelve false si no hay matchMedia', () => {
    delete window.matchMedia;
    const { result } = renderHook(() => useMediaQuery('(max-width: 900px)'));
    expect(result.current).toBe(false);
  });

  it('lee el valor inicial y se actualiza al cambiar', () => {
    const mm = instalarMatchMedia(() => false);
    const { result, unmount } = renderHook(() => useMediaQuery('(min-width: 1px)'));
    expect(result.current).toBe(false);

    act(() => mm.disparar(() => true));
    expect(result.current).toBe(true);

    unmount();
    expect(mm.oyentes.size).toBe(0);
  });

  it('usa addListener en navegadores antiguos', () => {
    const addListener = vi.fn();
    const removeListener = vi.fn();
    window.matchMedia = vi.fn(() => ({ matches: true, addListener, removeListener }));
    const { result, unmount } = renderHook(() => useMediaQuery('(max-width: 900px)'));
    expect(result.current).toBe(true);
    expect(addListener).toHaveBeenCalled();
    unmount();
    expect(removeListener).toHaveBeenCalled();
  });
});

describe('useEsMovil', () => {
  it('consulta el breakpoint de 900 px', () => {
    instalarMatchMedia((q) => q === MQ_MOVIL);
    const { result } = renderHook(() => useEsMovil());
    expect(MQ_MOVIL).toBe('(max-width: 900px)');
    expect(result.current).toBe(true);
  });
});
