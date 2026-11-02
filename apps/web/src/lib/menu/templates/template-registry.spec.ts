import { describe, expect, it } from 'vitest';
import { DEFAULT_TEMPLATE_KEY, resolveTemplateKey, TEMPLATE_FONTS } from './template-registry';

const TEMPLATE_KEYS = ['CLASICA', 'IMPACTO', 'GALERIA', 'RETRO', 'FRESCA', 'MOSAICO', 'FEED', 'CRISTAL', 'MERCADO', 'LATERAL'];

describe('resolveTemplateKey', () => {
  it('falls back to CLASICA for an unknown, empty or missing value', () => {
    expect(resolveTemplateKey('xyz')).toBe('CLASICA');
    expect(resolveTemplateKey('toString')).toBe('CLASICA');
    expect(resolveTemplateKey(null)).toBe(DEFAULT_TEMPLATE_KEY);
    expect(resolveTemplateKey(undefined)).toBe(DEFAULT_TEMPLATE_KEY);
  });

  it('keeps each of the ten known keys', () => {
    TEMPLATE_KEYS.forEach((key) => expect(resolveTemplateKey(key)).toBe(key));
  });
});

describe('TEMPLATE_FONTS', () => {
  it('declares fonts for exactly the ten templates', () => {
    expect(Object.keys(TEMPLATE_FONTS).sort()).toEqual([...TEMPLATE_KEYS].sort());
    Object.values(TEMPLATE_FONTS).forEach((fonts) => expect(fonts.length).toBeGreaterThan(0));
  });
});
