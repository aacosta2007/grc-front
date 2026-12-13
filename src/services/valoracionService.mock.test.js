import { beforeEach, describe, expect, it, vi } from 'vitest';

// Con REACT_APP_USE_MOCK la valoración la responde el mock (antes iba a la red: "Network Error")
vi.mock('./httpClient', () => ({
  default: { get: vi.fn(() => Promise.reject(new Error('Network Error'))), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  USE_MOCK: true,
}));
vi.mock('./mock/db', async (importOriginal) => ({ ...(await importOriginal()), delay: () => Promise.resolve() }));

import http from './httpClient';
import { resetMockDb } from './mock/db';
import * as valoracionService from './valoracionService';
import * as inventarioService from './inventarioService';

beforeEach(() => resetMockDb());

describe('valoracionService con el mock', () => {
  it('sirve la valoración de la orden 2478 y sus fotos sin tocar la red', async () => {
    const v = await valoracionService.getValoracion(2478);
    expect(v.detalles.length).toBeGreaterThan(0);
    expect(v.imagenes.length).toBe(12);
    const blob = await valoracionService.getImagenBlob(v.imagenes[0].id);
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('image/svg+xml');
    expect(http.get).not.toHaveBeenCalled();
  });

  it('los ids de las fotos de valoración no se repiten entre órdenes', async () => {
    const [a, b] = await Promise.all([valoracionService.getValoracion(2478), valoracionService.getValoracion(2481)]);
    const ids = [...a.imagenes, ...b.imagenes].map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('conteo, lista por filtro y marcar CESVI también van al mock', async () => {
    const conteo = await valoracionService.getConteo();
    expect(Object.values(conteo).every((n) => typeof n === 'number')).toBe(true);
    const sinCargar = await valoracionService.getOrdenesPorFiltro('Sin cargar a CESVI');
    expect(Array.isArray(sinCargar)).toBe(true);
    const marcada = await valoracionService.marcarCargadaCesvi(2481);
    expect(marcada.cargadaCesvi).toBe(true);
  });
});

describe('inventario sembrado en el mock', () => {
  it('la orden 2478 trae un acta con daños, testigos, firmas y 3 fotos', async () => {
    const acta = await inventarioService.getInventario(2478);
    expect(acta.danos.length).toBeGreaterThan(0);
    expect(acta.detalles.find((g) => g.categoria === 'TESTIGO').items.some((t) => t.marcado)).toBe(true);
    expect(acta.imagenes).toHaveLength(3);
    expect(await inventarioService.getFirmaBlob(acta.idInventario, 'taller')).toBeInstanceOf(Blob);
    expect(await inventarioService.getImagenBlob(acta.imagenes[0].id)).toBeInstanceOf(Blob);
  });
});
