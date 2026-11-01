import type { DishScanFieldsFragment, DishScanStatus } from '../../../graphql/generated/graphql';
import type { DishScanContext } from './load-scan-page';
import type { ArQuotaView } from './scan-entry';

// Test-only builders for the scan specs

export const ACTIVE_QUOTA: ArQuotaView = { active: true, limit: 20, used: 3, remaining: 17 };

export const buildScan = (status: DishScanStatus, overrides: Partial<DishScanFieldsFragment> = {}): DishScanFieldsFragment => ({
  uuid: '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d',
  status,
  stage: 1,
  photosCount: 64,
  coverage: 100,
  plateDiameterCm: 27,
  failureReason: null,
  glbUrl: null,
  usdzUrl: null,
  sizeBytes: null,
  submittedAt: status === 'CAPTURING' || status === 'UPLOADING' ? null : '2026-10-31T12:00:00.000Z',
  createdAt: '2026-10-31T11:55:00.000Z',
  ...overrides,
});

export const buildScanContext = (overrides: Partial<DishScanContext> = {}, dishOverrides: Partial<DishScanContext['dish']> = {}): DishScanContext => ({
  dish: {
    uuid: '7d6c5b4a-3f2e-4d1c-9b0a-8f7e6d5c4b3a',
    name: 'Pastel de zanahoria',
    slug: 'pastel-de-zanahoria',
    description: null,
    price: 180,
    imageUrl: null,
    imageUrls: [],
    modelGlbUrl: null,
    modelUsdzUrl: null,
    arSlotConsumed: false,
    isAvailable: true,
    sortOrder: 1,
    updatedAt: '2026-10-31T11:00:00.000Z',
    category: null,
    options: null,
    ...dishOverrides,
  },
  quota: ACTIVE_QUOTA,
  scans: [],
  ...overrides,
});
