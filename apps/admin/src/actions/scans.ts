import { ActionError, defineAction, type ActionAPIContext } from 'astro:actions';
import { PUBLIC_ORIGIN } from 'astro:env/server';
import { z } from 'astro/zod';
import { validate as isUuid } from 'uuid';
import {
  ApplyDishScanDocument,
  DiscardDishScanDocument,
  StartDishScanDocument,
  SubmitDishScanDocument,
  type DishScanFieldsFragment,
} from '../../graphql/generated/graphql';
import { apiRequest } from '../lib/api';
import { isSameOriginRequest } from '@flavorview/utils/bff/bff-response';
import { requireOwner } from '../lib/auth/require-owner';
import {
  MAX_COVERAGE_PERCENT,
  MAX_PLATE_DIAMETER_CM,
  MIN_COVERAGE_PERCENT,
  MIN_PLATE_DIAMETER_CM,
} from '../lib/scans/scan-constants';
import { SCAN_ERROR_MESSAGES, toScanFailure, type ScanFailure } from '../lib/scans/scan-errors';
import { toScanSnapshot, type ScanSnapshot } from '../lib/scans/scan-snapshot';

export type ScanActionResult = { ok: true; scan: ScanSnapshot } | ScanFailure;

const uuidSchema = z.string().refine((value) => isUuid(value), { error: SCAN_ERROR_MESSAGES.NOT_FOUND });

const startInput = z.object({ dishUuid: uuidSchema });

const submitInput = z.object({
  uuid: uuidSchema,
  plateDiameterCm: z.number().min(MIN_PLATE_DIAMETER_CM).max(MAX_PLATE_DIAMETER_CM),
  coverage: z.number().min(MIN_COVERAGE_PERCENT).max(MAX_COVERAGE_PERCENT),
});

const scanUuidInput = z.object({ uuid: uuidSchema });

// Astro's checkOrigin only covers form content types: these JSON actions check it themselves
const requireScanOwner = async (context: ActionAPIContext) => {
  if (!isSameOriginRequest(context.request, context.url, { isMutation: true, publicOrigin: PUBLIC_ORIGIN })) throw new ActionError({ code: 'FORBIDDEN' });
  return requireOwner(context);
};

// Every action answers with a result: a refused operation carries the domain code and the Spanish copy
const runScanOperation = async (operation: () => Promise<DishScanFieldsFragment>): Promise<ScanActionResult> => {
  try {
    return { ok: true, scan: toScanSnapshot(await operation()) };
  } catch (error) {
    return toScanFailure(error);
  }
};

const start = defineAction({
  accept: 'json',
  input: startInput,
  handler: async ({ dishUuid }, context): Promise<ScanActionResult> => {
    await requireScanOwner(context);
    return runScanOperation(async () => (await apiRequest(StartDishScanDocument, { dishUuid }, context)).data.startDishScan);
  },
});

const submit = defineAction({
  accept: 'json',
  input: submitInput,
  handler: async ({ uuid, plateDiameterCm, coverage }, context): Promise<ScanActionResult> => {
    await requireScanOwner(context);
    return runScanOperation(
      async () =>
        (await apiRequest(SubmitDishScanDocument, { uuid, args: { plateDiameterCm, coverage } }, context)).data.submitDishScan,
    );
  },
});

const apply = defineAction({
  accept: 'json',
  input: scanUuidInput,
  handler: async ({ uuid }, context): Promise<ScanActionResult> => {
    await requireScanOwner(context);
    return runScanOperation(async () => (await apiRequest(ApplyDishScanDocument, { uuid }, context)).data.applyDishScan);
  },
});

const discard = defineAction({
  accept: 'json',
  input: scanUuidInput,
  handler: async ({ uuid }, context): Promise<ScanActionResult> => {
    await requireScanOwner(context);
    return runScanOperation(async () => (await apiRequest(DiscardDishScanDocument, { uuid }, context)).data.discardDishScan);
  },
});

export const scans = { start, submit, apply, discard };
