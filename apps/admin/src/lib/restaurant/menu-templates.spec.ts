import { describe, expect, it } from 'vitest';
import {
  buildMenuTemplateSavedMessage,
  getMenuTemplateLabel,
  isMenuTemplate,
  MENU_TEMPLATE_FLASH_MESSAGES,
  MENU_TEMPLATE_OPTIONS,
  readMenuTemplateFormValue,
  toMenuTemplateFlashKey,
} from './menu-templates';

describe('menu template options', () => {
  it('lists the ten templates, Clásica first', () => {
    expect(MENU_TEMPLATE_OPTIONS).toHaveLength(10);
    expect(MENU_TEMPLATE_OPTIONS[0]?.key).toBe('CLASICA');
    expect(new Set(MENU_TEMPLATE_OPTIONS.map((option) => option.key)).size).toBe(10);
  });

  it('validates keys and resolves labels', () => {
    expect(isMenuTemplate('MOSAICO')).toBe(true);
    expect(isMenuTemplate('mosaico')).toBe(false);
    expect(isMenuTemplate('xyz')).toBe(false);
    expect(getMenuTemplateLabel('GALERIA')).toBe('Galería');
  });

  it('has one flash message per template that names it', () => {
    expect(Object.keys(MENU_TEMPLATE_FLASH_MESSAGES)).toHaveLength(10);
    expect(MENU_TEMPLATE_FLASH_MESSAGES[toMenuTemplateFlashKey('FEED')]).toBe(buildMenuTemplateSavedMessage('Feed'));
  });
});

describe('readMenuTemplateFormValue', () => {
  const formWith = (value?: string): FormData => {
    const formData = new FormData();
    if (value !== undefined) formData.set('template', value);
    return formData;
  };

  it('keeps a valid posted template', () => {
    expect(readMenuTemplateFormValue(formWith('RETRO'), 'CLASICA')).toBe('RETRO');
  });

  it('falls back to the saved one when missing or invalid', () => {
    expect(readMenuTemplateFormValue(formWith(), 'FRESCA')).toBe('FRESCA');
    expect(readMenuTemplateFormValue(formWith('nope'), 'FRESCA')).toBe('FRESCA');
  });
});
