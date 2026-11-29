import { afterEach, describe, expect, it, vi } from 'vitest';
import { comprimirImagen, medidasDestino, nombreJpg } from './comprimirImagen';

describe('medidasDestino', () => {
  it('reduce el lado mayor a 1920 px manteniendo la proporción', () => {
    expect(medidasDestino(4000, 3000)).toEqual({ ancho: 1920, alto: 1440 });
    expect(medidasDestino(3000, 4000)).toEqual({ ancho: 1440, alto: 1920 });
  });

  it('no amplía fotos pequeñas', () => {
    expect(medidasDestino(1280, 720)).toEqual({ ancho: 1280, alto: 720 });
    expect(medidasDestino(1920, 1080)).toEqual({ ancho: 1920, alto: 1080 });
  });
});

describe('nombreJpg', () => {
  it('cambia la extensión a .jpg', () => {
    expect(nombreJpg('golpe.png')).toBe('golpe.jpg');
    expect(nombreJpg('IMG_001.JPEG')).toBe('IMG_001.jpg');
    expect(nombreJpg('sin-extension')).toBe('sin-extension.jpg');
  });
});

describe('comprimirImagen', () => {
  const original = new File(['x'], 'foto.png', { type: 'image/png' });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sin createImageBitmap devuelve el archivo original', async () => {
    vi.stubGlobal('createImageBitmap', undefined);
    expect(await comprimirImagen(original)).toBe(original);
  });

  it('si la imagen no se puede leer devuelve el original', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('ilegible')));
    expect(await comprimirImagen(original)).toBe(original);
  });

  it('redimensiona, respeta la orientación EXIF y devuelve un JPEG 0,8', async () => {
    const close = vi.fn();
    const crear = vi.fn().mockResolvedValue({ width: 4032, height: 3024, close });
    vi.stubGlobal('createImageBitmap', crear);
    const ctx = { fillRect: vi.fn(), drawImage: vi.fn(), fillStyle: '' };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
    const toBlob = vi
      .spyOn(HTMLCanvasElement.prototype, 'toBlob')
      .mockImplementation((cb) => cb(new Blob(['jpg'], { type: 'image/jpeg' })));

    const r = await comprimirImagen(original);

    expect(crear).toHaveBeenCalledWith(original, { imageOrientation: 'from-image' });
    expect(ctx.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1920, 1440);
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.8);
    expect(r).toBeInstanceOf(File);
    expect(r.name).toBe('foto.jpg');
    expect(r.type).toBe('image/jpeg');
    expect(close).toHaveBeenCalled();
  });

  it('si el canvas no genera el blob devuelve el original', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 10, height: 10, close: vi.fn() }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ fillRect: vi.fn(), drawImage: vi.fn() });
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => cb(null));
    expect(await comprimirImagen(original)).toBe(original);
  });
});
