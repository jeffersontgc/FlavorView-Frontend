import { expect } from '@playwright/test';
import {
  ApiError,
  createGraphqlCaller,
  requestGraphql,
  uploadPhotoToApi,
  type GraphqlCaller,
  type GraphqlResult,
  type ScanRing,
} from './api';
import { MIN_SCAN_PHOTOS, PLATE_DIAMETER_CM, SCAN_PROCESSING_TIMEOUT_MS } from './constants';
import { readRootCredentials } from './web-be-env';

// FlavorView operations the specs set up or verify through the API (root and owner)

export type DishScanStatus =
  | 'CAPTURING'
  | 'UPLOADING'
  | 'QUEUED'
  | 'PROCESSING'
  | 'OPTIMIZING'
  | 'READY'
  | 'FAILED'
  | 'APPLIED'
  | 'DISCARDED';

export type DishScan = {
  uuid: string;
  status: DishScanStatus;
  stage: number;
  photosCount: number;
  failureReason: string | null;
  glbUrl: string | null;
  usdzUrl: string | null;
  sizeBytes: number | null;
  submittedAt: string | null;
  plateDiameterCm: number;
};

export type ArQuota = { active: boolean; limit: number; used: number; remaining: number };

export type Dish = { uuid: string; name: string; modelGlbUrl: string | null; modelUsdzUrl: string | null; arSlotConsumed: boolean };

export type PublicMenuDish = { uuid: string; name: string; modelGlbUrl: string | null; modelUsdzUrl: string | null };

const SCAN_FIELDS = 'uuid status stage photosCount failureReason glbUrl usdzUrl sizeBytes submittedAt plateDiameterCm';
const SCAN_POLL_INTERVALS_MS = [1000, 2000, 3000];

let rootCaller: GraphqlCaller | null = null;

export const getRootApi = (): GraphqlCaller => {
  if (!rootCaller) {
    const { email, password } = readRootCredentials();
    rootCaller = createGraphqlCaller(email, password);
  }
  return rootCaller;
};

export type NewRestaurant = { name: string; ownerEmail: string; ownerPassword: string; arDishesActive: boolean; arDishesLimit: number };

export const createRestaurantWithOwner = async (restaurant: NewRestaurant): Promise<string> => {
  const data = await getRootApi()<{ createRestaurant: { uuid: string } }>(
    'mutation Create($args: CreateRestaurantInput!) { createRestaurant(args: $args) { uuid } }',
    {
      args: {
        name: restaurant.name,
        currency: 'NIO',
        exchangeRate: 36.6,
        supportedCurrencies: ['NIO', 'USD'],
        arDishesActive: restaurant.arDishesActive,
        arDishesLimit: restaurant.arDishesLimit,
        owner: { email: restaurant.ownerEmail, firstName: 'Prueba', lastName: 'E2E', password: restaurant.ownerPassword },
      },
    },
  );
  return data.createRestaurant.uuid;
};

export const setArAccess = (restaurantUuid: string, arDishesActive: boolean, arDishesLimit: number): Promise<unknown> =>
  getRootApi()('mutation Ar($uuid: String!, $args: UpdateRestaurantInput!) { updateRestaurant(uuid: $uuid, args: $args) { status } }', {
    uuid: restaurantUuid,
    args: { arDishesActive, arDishesLimit },
  });

export const readRestaurantArFields = async (restaurantUuid: string): Promise<{ arDishesActive: boolean; arDishesLimit: number }> =>
  (
    await getRootApi()<{ restaurant: { arDishesActive: boolean; arDishesLimit: number } }>(
      'query R($uuid: String!) { restaurant(uuid: $uuid) { arDishesActive arDishesLimit } }',
      { uuid: restaurantUuid },
    )
  ).restaurant;

export const readPublicMenuDish = async (slug: string, dishUuid: string): Promise<PublicMenuDish | undefined> => {
  const { data, errors } = await requestGraphql<{ publicMenu: { categories: { dishes: PublicMenuDish[] }[] } }>(
    'query Menu($slug: String!) { publicMenu(slug: $slug) { categories { dishes { uuid name modelGlbUrl modelUsdzUrl } } } }',
    { slug },
  );
  if (!data) throw new ApiError([], errors.map(({ message }) => message).join(' | '));
  return data.publicMenu.categories.flatMap(({ dishes }) => dishes).find(({ uuid }) => uuid === dishUuid);
};

export type OwnerApi = ReturnType<typeof createOwnerApi>;

export const createOwnerApi = (email: string, password: string, tokenCacheFile?: string) => {
  const call = createGraphqlCaller(email, password, tokenCacheFile);

  const createCategory = async (name: string): Promise<string> =>
    (await call<{ createCategory: { uuid: string } }>('mutation C($args: CreateCategoryInput!) { createCategory(args: $args) { uuid } }', {
      args: { name },
    })).createCategory.uuid;

  const createDish = async (categoryUuid: string, name: string, extra: Record<string, unknown> = {}): Promise<string> =>
    (await call<{ createDish: { uuid: string } }>('mutation D($args: CreateDishInput!) { createDish(args: $args) { uuid } }', {
      args: { categoryUuid, name, price: 250, ...extra },
    })).createDish.uuid;

  const updateDish = (uuid: string, args: Record<string, unknown>): Promise<unknown> =>
    call('mutation U($uuid: String!, $args: UpdateDishInput!) { updateDish(uuid: $uuid, args: $args) { status } }', { uuid, args });

  const listDishUuids = async (): Promise<string[]> =>
    (await call<{ myDishes: { items: { uuid: string }[] } }>('query { myDishes(pagination: { take: 100 }) { items { uuid } } }')).myDishes.items.map(
      ({ uuid }) => uuid,
    );

  const removeDish = (uuid: string): Promise<unknown> => call('mutation R($uuid: String!) { removeDish(uuid: $uuid) { status } }', { uuid });

  const getDish = async (uuid: string): Promise<Dish> =>
    (await call<{ myDish: Dish }>('query D($uuid: String!) { myDish(uuid: $uuid) { uuid name modelGlbUrl modelUsdzUrl arSlotConsumed } }', { uuid })).myDish;

  const getDishPhotos = async (uuid: string): Promise<{ imageUrl: string | null; imageUrls: string[] }> =>
    (await call<{ myDish: { imageUrl: string | null; imageUrls: string[] } }>('query D($uuid: String!) { myDish(uuid: $uuid) { imageUrl imageUrls } }', { uuid })).myDish;

  const getSlug = async (): Promise<string> => (await call<{ myRestaurant: { slug: string } }>('query { myRestaurant { slug } }')).myRestaurant.slug;

  const getArQuota = async (): Promise<ArQuota> =>
    (await call<{ myArQuota: ArQuota }>('query { myArQuota { active limit used remaining } }')).myArQuota;

  const listScans = async (dishUuid: string): Promise<DishScan[]> =>
    (await call<{ myDishScans: DishScan[] }>(`query S($dishUuid: String!) { myDishScans(dishUuid: $dishUuid) { ${SCAN_FIELDS} } }`, { dishUuid }))
      .myDishScans;

  const getScan = async (uuid: string): Promise<DishScan> =>
    (await call<{ myDishScan: DishScan }>(`query S($uuid: String!) { myDishScan(uuid: $uuid) { ${SCAN_FIELDS} } }`, { uuid })).myDishScan;

  const startScanResult = (dishUuid: string): Promise<GraphqlResult<{ startDishScan: DishScan }>> =>
    call.result(`mutation S($dishUuid: String!) { startDishScan(dishUuid: $dishUuid) { ${SCAN_FIELDS} } }`, { dishUuid });

  const startScan = async (dishUuid: string): Promise<DishScan> =>
    (await call<{ startDishScan: DishScan }>(`mutation S($dishUuid: String!) { startDishScan(dishUuid: $dishUuid) { ${SCAN_FIELDS} } }`, { dishUuid }))
      .startDishScan;

  const submitScan = async (uuid: string, plateDiameterCm = PLATE_DIAMETER_CM, coverage = 100): Promise<DishScan> =>
    (await call<{ submitDishScan: DishScan }>(
      `mutation S($uuid: String!, $args: SubmitDishScanInput!) { submitDishScan(uuid: $uuid, args: $args) { ${SCAN_FIELDS} } }`,
      { uuid, args: { plateDiameterCm, coverage } },
    )).submitDishScan;

  const applyScan = async (uuid: string): Promise<DishScan> =>
    (await call<{ applyDishScan: DishScan }>(`mutation A($uuid: String!) { applyDishScan(uuid: $uuid) { ${SCAN_FIELDS} } }`, { uuid })).applyDishScan;

  // Uploads `count` photos (indexes from `firstIndex`) through the REST endpoint, spread over the rings
  const uploadPhotos = async (scanUuid: string, count: number, firstIndex = 0): Promise<number> => {
    const token = await call.token();
    const rings: ScanRing[] = ['low', 'mid', 'top'];
    let photosCount = 0;
    for (let offset = 0; offset < count; offset++) {
      const index = firstIndex + offset;
      const { status, body } = await uploadPhotoToApi(token, scanUuid, index, rings[index % rings.length]);
      if (status !== 201) throw new Error(`Photo ${index} upload answered ${status}`);
      photosCount = (body as { photosCount: number }).photosCount;
    }
    return photosCount;
  };

  // A scan sent to the (fake) provider without the camera: start, the minimum photos, submit
  const createSubmittedScan = async (dishUuid: string): Promise<DishScan> => {
    const scan = await startScan(dishUuid);
    await uploadPhotos(scan.uuid, MIN_SCAN_PHOTOS);
    return submitScan(scan.uuid);
  };

  const waitForScanStatus = async (
    uuid: string,
    statuses: readonly DishScanStatus[],
    timeoutMs = SCAN_PROCESSING_TIMEOUT_MS,
  ): Promise<DishScan> => {
    let latest: DishScan | null = null;
    await expect
      .poll(
        async () => {
          latest = await getScan(uuid);
          return latest.status;
        },
        { timeout: timeoutMs, intervals: SCAN_POLL_INTERVALS_MS, message: `scan ${uuid} never reached ${statuses.join('/')}` },
      )
      .toMatch(new RegExp(`^(${statuses.join('|')})$`));
    return latest as unknown as DishScan;
  };

  return {
    call,
    createCategory,
    createDish,
    getDishPhotos,
    updateDish,
    listDishUuids,
    removeDish,
    getDish,
    getSlug,
    getArQuota,
    listScans,
    getScan,
    startScan,
    startScanResult,
    submitScan,
    applyScan,
    uploadPhotos,
    createSubmittedScan,
    waitForScanStatus,
  };
};
