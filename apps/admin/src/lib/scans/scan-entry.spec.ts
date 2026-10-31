import { describe, expect, it } from 'vitest';
import { SCAN_COPY } from './capture/scan-copy';
import { canStartNewScan, getScansLeft, getStageLabel, resolveScanEntryState, type ScanEntryInput } from './scan-entry';
import { ACTIVE_QUOTA, buildScan } from './scan.test-helper';

const input = (overrides: Partial<ScanEntryInput> = {}): ScanEntryInput => ({
  quota: ACTIVE_QUOTA,
  scans: [],
  isSlotConsumed: false,
  ...overrides,
});

const FULL_QUOTA = { active: true, limit: 20, used: 20, remaining: 0 };
const STAGES = SCAN_COPY.processing.stages;

describe('resolveScanEntryState (the inspector card "Dale vida en 3D")', () => {
  it('says inactive when 3D is off for the restaurant, whatever the scans say', () => {
    const state = resolveScanEntryState(input({ quota: { ...ACTIVE_QUOTA, active: false }, scans: [buildScan('READY')] }));

    expect(state).toEqual({ kind: 'inactive' });
  });

  it('offers a scan when nothing blocks it', () => {
    expect(resolveScanEntryState(input())).toEqual({ kind: 'can_scan' });
  });

  it.each(['QUEUED', 'PROCESSING', 'OPTIMIZING'] as const)('shows %s as in progress with its stage', (status) => {
    const scan = buildScan(status, { stage: 3 });

    expect(resolveScanEntryState(input({ scans: [scan] }))).toEqual({ kind: 'in_progress', scan, stageLabel: STAGES[2] });
  });

  it.each(['CAPTURING', 'UPLOADING'] as const)('shows %s as an unfinished scan', (status) => {
    const scan = buildScan(status);

    expect(resolveScanEntryState(input({ scans: [scan] }))).toEqual({ kind: 'unfinished', scan });
  });

  it('shows a ready model to review', () => {
    const scan = buildScan('READY');

    expect(resolveScanEntryState(input({ scans: [scan] }))).toEqual({ kind: 'ready', scan });
  });

  it('shows a failed scan with retry when another scan can start', () => {
    const scan = buildScan('FAILED', { failureReason: 'Faltan fotos' });

    expect(resolveScanEntryState(input({ scans: [scan] }))).toEqual({ kind: 'failed', scan, canRetry: true });
  });

  it('shows a failed scan without retry when the dish used its 3 scans', () => {
    const scans = [buildScan('FAILED'), buildScan('FAILED'), buildScan('FAILED')];

    expect(resolveScanEntryState(input({ scans }))).toMatchObject({ kind: 'failed', canRetry: false });
  });

  it('shows a failed scan without retry when the quota is full and the dish has no slot', () => {
    expect(resolveScanEntryState(input({ quota: FULL_QUOTA, scans: [buildScan('FAILED')] }))).toMatchObject({ kind: 'failed', canRetry: false });
  });

  it('skips discarded scans and judges by the newest one that matters', () => {
    const ready = buildScan('READY');
    const discarded = buildScan('DISCARDED', { submittedAt: null });

    expect(resolveScanEntryState(input({ scans: [discarded, ready] }))).toEqual({ kind: 'ready', scan: ready });
  });

  it('treats an applied scan like no scan: the dish can be scanned again', () => {
    expect(resolveScanEntryState(input({ scans: [buildScan('APPLIED')], isSlotConsumed: true }))).toEqual({ kind: 'can_scan' });
  });

  it('says dish_limit once 3 scans were sent, discarded ones included', () => {
    const scans = [buildScan('DISCARDED'), buildScan('DISCARDED'), buildScan('DISCARDED')];

    expect(resolveScanEntryState(input({ scans }))).toEqual({ kind: 'dish_limit' });
  });

  it('says quota_limit when the restaurant has no 3D slot left and the dish holds none', () => {
    expect(resolveScanEntryState(input({ quota: FULL_QUOTA }))).toEqual({ kind: 'quota_limit', used: 20, limit: 20 });
  });

  it('lets a dish that already holds a slot rescan at the quota limit', () => {
    expect(resolveScanEntryState(input({ quota: FULL_QUOTA, isSlotConsumed: true }))).toEqual({ kind: 'can_scan' });
  });
});

describe('getScansLeft / canStartNewScan', () => {
  it('counts only scans sent to KIRI against the 3 per dish', () => {
    const unsent = buildScan('DISCARDED', { submittedAt: null });

    expect(getScansLeft([])).toBe(3);
    expect(getScansLeft([unsent, buildScan('FAILED')])).toBe(2);
    expect(getScansLeft([buildScan('FAILED'), buildScan('FAILED'), buildScan('READY'), buildScan('READY')])).toBe(0);
  });

  it('refuses a new scan when inactive, out of scans or out of quota', () => {
    const failed = (count: number) => Array.from({ length: count }, () => buildScan('FAILED'));

    expect(canStartNewScan(input())).toBe(true);
    expect(canStartNewScan(input({ quota: { ...ACTIVE_QUOTA, active: false } }))).toBe(false);
    expect(canStartNewScan(input({ scans: failed(3) }))).toBe(false);
    expect(canStartNewScan(input({ quota: FULL_QUOTA }))).toBe(false);
  });
});

describe('getStageLabel', () => {
  it('starts a scan in progress at step 2 and never goes past the last step', () => {
    expect(getStageLabel(0)).toBe(STAGES[1]);
    expect(getStageLabel(1)).toBe(STAGES[1]);
    expect(getStageLabel(4)).toBe(STAGES[3]);
    expect(getStageLabel(5)).toBe(STAGES[4]);
    expect(getStageLabel(9)).toBe(STAGES[STAGES.length - 1]);
  });
});
