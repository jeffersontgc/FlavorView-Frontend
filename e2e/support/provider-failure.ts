import { expect } from '@playwright/test';
import { getE2ePool } from './database';
import type { DishScan, OwnerApi } from './flavorview-api';

// Makes the photogrammetry provider report a job as failed, without restarting the API with FAKE_PROVIDER_FAIL
// (which would fail every scan of the suite). Once the scan is processing, its job id is swapped for one the fake
// provider does not know: its next poll answers "failed" (KIRI's "job not found"), and the worker records the
// failure exactly as it would for a real KIRI failure

export const UNKNOWN_JOB_FAILURE_REASON = 'KIRI no encuentra este trabajo. Intenta de nuevo.';
const UNKNOWN_JOB_ID = 'e2e-unknown-job';
const PROCESSING_TIMEOUT_MS = 60_000;
const FAILURE_TIMEOUT_MS = 90_000;

export const failScanAtProvider = async (api: OwnerApi, scanUuid: string): Promise<DishScan> => {
  await api.waitForScanStatus(scanUuid, ['PROCESSING'], PROCESSING_TIMEOUT_MS);
  const swapped = await getE2ePool().query(
    `UPDATE dish_scans SET provider_job_id = $2, next_attempt_at = now()
     WHERE uuid = $1 AND status = 'processing' AND provider_job_id LIKE 'fake-%'`,
    [scanUuid, UNKNOWN_JOB_ID],
  );
  expect(swapped.rowCount, 'the scan was still processing at the provider').toBe(1);
  return api.waitForScanStatus(scanUuid, ['FAILED'], FAILURE_TIMEOUT_MS);
};
