import { describe, expect, it } from 'vitest';
import { getTranslator } from '../i18n/i18n';
import {
  buildDishGallerySlides,
  buildSlideLabel,
  chooseDishPhotoFit,
  clampSlideIndex,
  getDishPhotoUrls,
  getSlideIndexAt,
  getSlideIndexForKey,
  isGalleryKey,
} from './dish-gallery';

const MAIN = 'https://cdn.test/main.jpg';
const SIDE = 'https://cdn.test/side.jpg';
const TOP = 'https://cdn.test/top.jpg';

describe('dish gallery slides', () => {
  it('keeps the photos in the order the API sends them (main first)', () => {
    expect(getDishPhotoUrls({ imageUrl: MAIN, imageUrls: [MAIN, SIDE, TOP] })).toEqual([MAIN, SIDE, TOP]);
  });

  it('falls back to the main photo when the gallery is empty, and to nothing without photos', () => {
    expect(getDishPhotoUrls({ imageUrl: MAIN, imageUrls: [] })).toEqual([MAIN]);
    expect(getDishPhotoUrls({ imageUrl: null, imageUrls: [] })).toEqual([]);
  });

  it('puts the 3D viewer first when the dish has a model', () => {
    expect(buildDishGallerySlides({ imageUrl: MAIN, imageUrls: [MAIN, SIDE] }, true)).toEqual([
      { kind: 'model' },
      { kind: 'photo', url: MAIN },
      { kind: 'photo', url: SIDE },
    ]);
    expect(buildDishGallerySlides({ imageUrl: MAIN, imageUrls: [MAIN] }, false)).toEqual([{ kind: 'photo', url: MAIN }]);
  });

  it('labels each slide by its position among all slides', () => {
    expect(buildSlideLabel({ kind: 'photo', url: SIDE }, 2, 5, getTranslator('es'))).toBe('Foto 2 de 5');
    expect(buildSlideLabel({ kind: 'model' }, 1, 3, getTranslator('es'))).toBe('Modelo 3D 1 de 3');
  });
});

describe('dish gallery index', () => {
  it('reads the current slide from the scroll position, rounding to the nearest one', () => {
    expect(getSlideIndexAt(0, 360, 3)).toBe(0);
    expect(getSlideIndexAt(190, 360, 3)).toBe(1);
    expect(getSlideIndexAt(720, 360, 3)).toBe(2);
    // Overscroll and a track not laid out yet stay in range
    expect(getSlideIndexAt(5000, 360, 3)).toBe(2);
    expect(getSlideIndexAt(-40, 360, 3)).toBe(0);
    expect(getSlideIndexAt(100, 0, 3)).toBe(0);
  });

  it('clamps any index to the slides there are', () => {
    expect(clampSlideIndex(-1, 3)).toBe(0);
    expect(clampSlideIndex(7, 3)).toBe(2);
    expect(clampSlideIndex(0, 0)).toBe(0);
  });

  it('steps one slide with the arrows, without wrapping, and jumps with Home and End', () => {
    expect(getSlideIndexForKey('ArrowRight', 0, 3)).toBe(1);
    expect(getSlideIndexForKey('ArrowRight', 2, 3)).toBe(2);
    expect(getSlideIndexForKey('ArrowLeft', 0, 3)).toBe(0);
    expect(getSlideIndexForKey('ArrowLeft', 2, 3)).toBe(1);
    expect(getSlideIndexForKey('Home', 2, 3)).toBe(0);
    expect(getSlideIndexForKey('End', 0, 3)).toBe(2);
  });

  it('only handles the gallery keys', () => {
    expect(isGalleryKey('ArrowRight')).toBe(true);
    expect(isGalleryKey('ArrowDown')).toBe(false);
    expect(isGalleryKey('Enter')).toBe(false);
  });
});

describe('dish photo fit', () => {
  it('fills the card with a landscape photo between about 4:3 and 16:9', () => {
    expect(chooseDishPhotoFit(1360, 1020)).toBe('cover');
    expect(chooseDishPhotoFit(1920, 1080)).toBe('cover');
    expect(chooseDishPhotoFit(1500, 1250)).toBe('cover');
  });

  it('shows square, portrait and panoramic photos whole', () => {
    expect(chooseDishPhotoFit(1000, 1000)).toBe('contain');
    expect(chooseDishPhotoFit(600, 1200)).toBe('contain');
    expect(chooseDishPhotoFit(2400, 800)).toBe('contain');
  });

  it('never crops an image whose size is unknown', () => {
    expect(chooseDishPhotoFit(0, 0)).toBe('contain');
    expect(chooseDishPhotoFit(Number.NaN, 300)).toBe('contain');
  });
});
