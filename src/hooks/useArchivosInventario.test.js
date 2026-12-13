import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

vi.mock('../services/inventarioService', () => ({ getFirmaBlob: vi.fn(), getImagenBlob: vi.fn() }));

import * as inventarioService from '../services/inventarioService';
import useArchivosInventario from './useArchivosInventario';

const acta = { idInventario: 12, imagenes: [{ id: 7 }, { id: 8 }, { id: 9 }] };
const createOriginal = URL.createObjectURL;
const revokeOriginal = URL.revokeObjectURL;

beforeEach(() => {
  let n = 0;
  URL.createObjectURL = vi.fn(() => `blob:${++n}`);
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  URL.createObjectURL = createOriginal;
  URL.revokeObjectURL = revokeOriginal;
  vi.clearAllMocks();
});

describe('useArchivosInventario', () => {
  it('baja solo las dos firmas, nunca las fotos del acta', async () => {
    inventarioService.getFirmaBlob.mockResolvedValue(new Blob(['png'], { type: 'image/png' }));
    const { result } = renderHook(() => useArchivosInventario(acta));
    await waitFor(() => expect(result.current.listo).toBe(true));
    expect(inventarioService.getFirmaBlob.mock.calls).toEqual([
      [12, 'taller'],
      [12, 'cliente'],
    ]);
    expect(inventarioService.getImagenBlob).not.toHaveBeenCalled();
    expect(result.current).toEqual({ firmaTaller: 'blob:1', firmaCliente: 'blob:2', listo: true, error: '' });
  });

  it('si una firma falla queda listo con el aviso, y libera los URLs al desmontar', async () => {
    inventarioService.getFirmaBlob.mockResolvedValueOnce(new Blob(['png'])).mockRejectedValueOnce(new Error('404'));
    const { result, unmount } = renderHook(() => useArchivosInventario(acta));
    await waitFor(() => expect(result.current.listo).toBe(true));
    expect(result.current.firmaCliente).toBeNull();
    expect(result.current.error).toMatch(/firmas/);
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
  });

  it('sin acta no pide nada', () => {
    const { result } = renderHook(() => useArchivosInventario(null));
    expect(result.current.listo).toBe(false);
    expect(inventarioService.getFirmaBlob).not.toHaveBeenCalled();
  });
});
