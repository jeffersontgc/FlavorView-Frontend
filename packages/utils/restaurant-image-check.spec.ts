import { describe, expect, it } from 'vitest';
import { evaluateImageDimensions } from './restaurant-image-check';
import { buildImageSpecLegend, RESTAURANT_IMAGE_SPECS } from './restaurant-image-specs';

describe('RESTAURANT_IMAGE_SPECS', () => {
  it('has one exact size per kind', () => {
    expect(Object.fromEntries(Object.entries(RESTAURANT_IMAGE_SPECS).map(([kind, spec]) => [kind, spec.size]))).toEqual({
      logo: { width: 1024, height: 1024 },
      cover: { width: 1920, height: 1080 },
      dishPhoto: { width: 1600, height: 1200 },
    });
  });
});

describe('evaluateImageDimensions', () => {
  it('approves only the exact size', () => {
    expect(evaluateImageDimensions('cover', 1920, 1080)).toEqual({ level: 'ok', message: '1920 × 1080 px · tamaño exacto' });
    expect(evaluateImageDimensions('logo', 1024, 1024)?.level).toBe('ok');
  });

  it('warns about a small linked image with the wrong shape, and suggests uploading', () => {
    expect(evaluateImageDimensions('cover', 800, 600)).toEqual({
      level: 'warning',
      message:
        '800 × 600 px · La portada debería ser horizontal (16:9). Es más pequeña que 1920 × 1080 px: se verá borrosa. Sube la foto para guardarla en el tamaño exacto',
    });
  });

  it('warns about a bigger image of the right shape', () => {
    expect(evaluateImageDimensions('dishPhoto', 4000, 3000)?.message).toBe(
      '4000 × 3000 px · Es más grande de lo necesario: tarda más en cargar. Sube la foto para guardarla en el tamaño exacto',
    );
  });

  it('says nothing when the size is unknown', () => {
    expect(evaluateImageDimensions('logo', 0, 0)).toBeUndefined();
  });
});

describe('buildImageSpecLegend', () => {
  it('states the exact size, with no minimum', () => {
    expect(buildImageSpecLegend('cover')).toBe('Se guarda en 1920 × 1080 px (16:9). Recorta la foto para elegir qué se ve.');
    expect(buildImageSpecLegend('logo')).not.toMatch(/mínimo/);
  });
});
