import type { DishScanFieldsFragment, DishScanStatus } from '../../../graphql/generated/graphql';
import { SCAN_COPY } from './capture/scan-copy';
import { MAX_SCANS_PER_DISH } from './scan-constants';

// What the owner can do with a dish's 3D scan right now. Shared by the inspector card ("Dale vida en 3D")
// and the full-screen scan page, so both always agree

export type ArQuotaView = { active: boolean; limit: number; used: number; remaining: number };

export type ScanEntryState =
  | { kind: 'inactive' }
  | { kind: 'in_progress'; scan: DishScanFieldsFragment; stageLabel: string }
  | { kind: 'unfinished'; scan: DishScanFieldsFragment }
  | { kind: 'ready'; scan: DishScanFieldsFragment }
  | { kind: 'failed'; scan: DishScanFieldsFragment; canRetry: boolean }
  | { kind: 'dish_limit' }
  | { kind: 'quota_limit'; used: number; limit: number }
  | { kind: 'can_scan' };

export type ScanEntryInput = {
  quota: ArQuotaView;
  // Newest first, as myDishScans answers
  scans: readonly DishScanFieldsFragment[];
  // The dish already holds one of the restaurant's 3D slots (rescans do not take another)
  isSlotConsumed: boolean;
};

const WORKER_STATUSES: readonly DishScanStatus[] = ['QUEUED', 'PROCESSING', 'OPTIMIZING'];
const CAPTURE_STATUSES: readonly DishScanStatus[] = ['CAPTURING', 'UPLOADING'];
const FIRST_STAGE = 1;
// A scan being processed already has its photos on the server: it is at least at step 2 ("Armando la forma")
const FIRST_WORKING_STAGE = 2;

// Only scans sent to KIRI count against the per-dish cap (discarded ones included, as in the API)
export const countSentScans = (scans: readonly DishScanFieldsFragment[]): number =>
  scans.filter(({ submittedAt }) => submittedAt !== null).length;

export const getScansLeft = (scans: readonly DishScanFieldsFragment[]): number =>
  Math.max(0, MAX_SCANS_PER_DISH - countSentScans(scans));

// Label of the step a scan in progress is at (queued, processing, optimizing)
export const getStageLabel = (stage: number): string => {
  const stages = SCAN_COPY.processing.stages;
  return stages[Math.min(Math.max(stage, FIRST_WORKING_STAGE), stages.length) - FIRST_STAGE] ?? stages[0];
};

// A discarded attempt says nothing about the dish: the newest scan that still matters wins
const findLatestRelevantScan = (scans: readonly DishScanFieldsFragment[]): DishScanFieldsFragment | undefined =>
  scans.find(({ status }) => status !== 'DISCARDED');

const isBlockedByQuota = ({ quota, isSlotConsumed }: ScanEntryInput): boolean => !isSlotConsumed && quota.remaining <= 0;

// Can a brand-new scan start (the API checks it again)?
export const canStartNewScan = (input: ScanEntryInput): boolean =>
  input.quota.active && getScansLeft(input.scans) > 0 && !isBlockedByQuota(input);

export const resolveScanEntryState = (input: ScanEntryInput): ScanEntryState => {
  if (!input.quota.active) return { kind: 'inactive' };
  const latest = findLatestRelevantScan(input.scans);
  if (latest && WORKER_STATUSES.includes(latest.status)) {
    return { kind: 'in_progress', scan: latest, stageLabel: getStageLabel(latest.stage) };
  }
  if (latest && CAPTURE_STATUSES.includes(latest.status)) return { kind: 'unfinished', scan: latest };
  if (latest?.status === 'READY') return { kind: 'ready', scan: latest };
  if (latest?.status === 'FAILED') return { kind: 'failed', scan: latest, canRetry: canStartNewScan(input) };
  if (getScansLeft(input.scans) === 0) return { kind: 'dish_limit' };
  if (isBlockedByQuota(input)) return { kind: 'quota_limit', used: input.quota.used, limit: input.quota.limit };
  return { kind: 'can_scan' };
};
