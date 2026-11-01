import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { E2E_PREFIX } from '../../support/constants';
import { getE2ePool } from '../../support/database';
import { DISH_PHOTO_FILE, PLATE_MODEL_FILE } from '../../support/paths';
import { getRuntime } from '../../support/runtime';
import { ensureHeavyPhoto } from './heavy-photo';
import { EXCHANGE_RATE, SEED_RESTAURANTS, type SeedCategory, type SeedDish, type SeedRestaurant } from './menu-data';

// Seeds the menu restaurants straight into the E2E database (the owner panel cannot set models or flags), with their
// images and model served by the suite's API from its temporary storage (/files). The cover and the dish photos are
// phone-camera size (heavy-photo.ts), the logo is small. Read-only for the specs, so one
// seed per worker is enough; the worker deletes it at the end and the global teardown catches leftovers (e2e- slug).

export type SeededMenu = { key: SeedRestaurant['key']; name: string; slug: string; logoUrl: string | null; coverUrl: string | null };
export type SeededMenus = Record<SeedRestaurant['key'], SeededMenu>;

type MediaUrls = { photo: string; logo: string; cover: string; glb: string; usdz: string; gallery: string[] };

// Distinct files (so a spec can tell them apart by URL) for the dishes with a photo gallery
const GALLERY_FILE_NAMES = ['gallery-1.jpg', 'gallery-2.jpg', 'gallery-3.jpg', 'gallery-4.jpg', 'gallery-5.jpg'];

// Not a real USDZ: Quick Look is never opened in the suite, the URL only has to exist
const FAKE_USDZ_BYTES = Buffer.from('e2e usdz placeholder');

const writeMediaFiles = (folder: string, heavyPhotoFile: string): MediaUrls => {
  const { storageDir, filesUrl } = getRuntime();
  const directory = join(storageDir, folder);
  mkdirSync(directory, { recursive: true });
  copyFileSync(DISH_PHOTO_FILE, join(directory, 'logo.jpg'));
  ['photo.jpg', 'cover.jpg'].forEach((name) => copyFileSync(heavyPhotoFile, join(directory, name)));
  GALLERY_FILE_NAMES.forEach((name) => copyFileSync(DISH_PHOTO_FILE, join(directory, name)));
  copyFileSync(PLATE_MODEL_FILE, join(directory, 'plate.glb'));
  writeFileSync(join(directory, 'plate.usdz'), FAKE_USDZ_BYTES);
  const base = `${filesUrl}/${folder}`;
  return {
    photo: `${base}/photo.jpg`,
    logo: `${base}/logo.jpg`,
    cover: `${base}/cover.jpg`,
    glb: `${base}/plate.glb`,
    usdz: `${base}/plate.usdz`,
    gallery: GALLERY_FILE_NAMES.map((name) => `${base}/${name}`),
  };
};

// The dish photos in the owner's order and the main one, as the API stores them (image_url is one of image_urls)
const buildDishPhotos = (dish: SeedDish, media: MediaUrls): { imageUrl: string | null; imageUrls: string[] } => {
  const imageUrls = dish.galleryPhotoCount ? media.gallery.slice(0, dish.galleryPhotoCount) : dish.hasPhoto ? [media.photo] : [];
  return { imageUrl: imageUrls[dish.mainPhotoIndex ?? 0] ?? null, imageUrls };
};

const insertDish = async (client: pg.PoolClient, categoryId: number, dish: SeedDish, sortOrder: number, media: MediaUrls): Promise<void> => {
  const photos = buildDishPhotos(dish, media);
  const { rows } = await client.query<{ id: number }>(
    `INSERT INTO dishes (uuid, category_id, name, slug, description, price, image_url, image_urls, model_glb_url, model_usdz_url, is_available, sort_order)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::text[], $9, $10, $11, $12) RETURNING id`,
    [
      uuidv4(),
      categoryId,
      dish.name,
      dish.slug,
      dish.description,
      dish.price,
      photos.imageUrl,
      photos.imageUrls,
      dish.hasModel ? media.glb : null,
      dish.hasModel ? media.usdz : null,
      dish.isAvailable,
      sortOrder,
    ],
  );
  const dishId = rows[0]?.id;
  for (const [optionIndex, option] of dish.options.entries()) {
    const optionRows = await client.query<{ id: number }>(
      `INSERT INTO dish_options (uuid, dish_id, name, is_required, min_selections, max_selections, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [uuidv4(), dishId, option.name, option.minSelections > 0, option.minSelections, option.maxSelections, optionIndex],
    );
    for (const [itemIndex, item] of option.items.entries()) {
      await client.query(
        `INSERT INTO dish_option_items (uuid, dish_option_id, name, additional_price, sort_order) VALUES ($1, $2, $3, $4, $5)`,
        [uuidv4(), optionRows.rows[0]?.id, item.name, item.additionalPrice, itemIndex],
      );
    }
  }
};

const insertCategory = async (client: pg.PoolClient, restaurantId: number, category: SeedCategory, sortOrder: number, media: MediaUrls): Promise<void> => {
  const { rows } = await client.query<{ id: number }>(
    `INSERT INTO categories (uuid, restaurant_id, name, slug, description, sort_order) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [uuidv4(), restaurantId, category.name, category.slug, category.description, sortOrder],
  );
  const categoryId = rows[0]?.id ?? 0;
  for (const [index, dish] of category.dishes.entries()) await insertDish(client, categoryId, dish, index, media);
};

const insertRestaurant = async (client: pg.PoolClient, restaurant: SeedRestaurant, slug: string, media: MediaUrls): Promise<SeededMenu> => {
  const logoUrl = restaurant.hasLogo ? media.logo : null;
  const coverUrl = restaurant.hasCover ? media.cover : null;
  const { rows } = await client.query<{ id: number }>(
    `INSERT INTO restaurants (uuid, name, slug, logo_url, cover_image_url, city, country, currency, supported_currencies, exchange_rate,
       is_active, brand_color, ar_dishes_active, ar_dishes_limit)
     VALUES ($1, $2, $3, $4, $5, 'Granada', 'Nicaragua', 'NIO', $6::varchar[], $7, $8, $9, true, 5) RETURNING id`,
    [uuidv4(), restaurant.name, slug, logoUrl, coverUrl, ['NIO', 'USD'], EXCHANGE_RATE, restaurant.isActive, restaurant.brandColor],
  );
  const restaurantId = rows[0]?.id ?? 0;
  for (const [index, category] of restaurant.categories.entries()) await insertCategory(client, restaurantId, category, index, media);
  return { key: restaurant.key, name: restaurant.name, slug, logoUrl, coverUrl };
};

const buildStamp = (slot: number): string => `${E2E_PREFIX}${getRuntime().runId}-p${slot}`;

// Categories, dishes and options go by FK cascade
export const deleteMenus = async (slot: number): Promise<void> => {
  const stamp = buildStamp(slot);
  await getE2ePool().query('DELETE FROM restaurants WHERE slug LIKE $1', [`${stamp}-%`]);
  rmSync(join(getRuntime().storageDir, `${stamp}-menu`), { recursive: true, force: true });
};

// A restarted worker (same slot) replaces the seed of the one before it
export const seedMenus = async (slot: number): Promise<SeededMenus> => {
  await deleteMenus(slot);
  const stamp = buildStamp(slot);
  const media = writeMediaFiles(`${stamp}-menu`, await ensureHeavyPhoto(slot));
  const client = await getE2ePool().connect();
  try {
    await client.query('BEGIN');
    const seeded: Partial<SeededMenus> = {};
    for (const restaurant of SEED_RESTAURANTS) {
      seeded[restaurant.key] = await insertRestaurant(client, restaurant, `${stamp}-${restaurant.key}`, media);
    }
    await client.query('COMMIT');
    return seeded as SeededMenus;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

