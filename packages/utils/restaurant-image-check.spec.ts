import { describe, expect, it } from 'vitest';
import { evaluateImageDimensions } from './restaurant-image-check';
import { buildImageSpecLegend } from './restaurant-image-specs';

describe('evaluateImageDimensions', () => {
  it('approves a cover in the recommended size', () => {
    expect(evaluateImageDimensions('cover', 1600, 900)).toEqual({ level: 'ok', message: '1600 × 900 px · buena calidad' });
  });

  it('warns about a small cover that is also not wide enough', () => {
    expect(evaluateImageDimensions('cover', 800, 600)).toEqual({
      level: 'warning',
      message: '800 × 600 px · muy pequeña, se verá borrosa. Usa al menos 1200 × 630. La portada debería ser horizontal (16:9)',
    });
  });

  it('accepts a 2:1 cover and a square logo, and warns about a wide logo', () => {
    expect(evaluateImageDimensions('cover', 2000, 1000)?.level).toBe('ok');
    expect(evaluateImageDimensions('logo', 512, 512)?.level).toBe('ok');
    expect(evaluateImageDimensions('logo', 1200, 600)?.message).toBe('1200 × 600 px · El logo debería ser cuadrado');
  });

  it('says nothing when the size is unknown', () => {
    expect(evaluateImageDimensions('logo', 0, 0)).toBeUndefined();
  });
});

describe('buildImageSpecLegend', () => {
  it('renders the cover legend from the spec', () => {
    expect(buildImageSpecLegend('cover')).toBe(
      'Portada horizontal · Recomendado 1920 × 1080 px (mínimo 1200 × 630) · JPG/WebP · máx. 2 MB · el centro de la foto es lo que siempre se ve',
    );
  });
});
