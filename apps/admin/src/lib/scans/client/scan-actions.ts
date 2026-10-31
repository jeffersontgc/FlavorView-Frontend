import { actions } from 'astro:actions';
import type { ScanActionResult } from '../../../actions/scans';
import { SCAN_ERROR_MESSAGES } from '../scan-errors';
import type { ScanSnapshot } from '../scan-snapshot';

// The four scan actions from the browser, flattened to "the scan" or "a message to show". Browser only

export type ScanActionOutcome = { ok: true; scan: ScanSnapshot } | { ok: false; message: string; isUnauthorized: boolean };

type ActionCallResult = { data?: ScanActionResult; error?: { code?: string } };

const UNAUTHORIZED_CODE = 'UNAUTHORIZED';
const NETWORK_FAILURE: ScanActionOutcome = { ok: false, message: SCAN_ERROR_MESSAGES.GENERIC, isUnauthorized: false };

const toOutcome = ({ data, error }: ActionCallResult): ScanActionOutcome => {
  if (error) return { ok: false, message: SCAN_ERROR_MESSAGES.GENERIC, isUnauthorized: error.code === UNAUTHORIZED_CODE };
  if (!data) return NETWORK_FAILURE;
  return data.ok ? { ok: true, scan: data.scan } : { ok: false, message: data.message, isUnauthorized: false };
};

// A dropped connection makes the call itself reject: it becomes the generic message, never an unhandled error
const call = (request: () => Promise<ActionCallResult>): Promise<ScanActionOutcome> =>
  request().then(toOutcome, () => NETWORK_FAILURE);

export const startScan = (dishUuid: string): Promise<ScanActionOutcome> => call(() => actions.scans.start({ dishUuid }));

export const submitScan = (uuid: string, plateDiameterCm: number, coverage: number): Promise<ScanActionOutcome> =>
  call(() => actions.scans.submit({ uuid, plateDiameterCm, coverage }));

export const applyScan = (uuid: string): Promise<ScanActionOutcome> => call(() => actions.scans.apply({ uuid }));

export const discardScan = (uuid: string): Promise<ScanActionOutcome> => call(() => actions.scans.discard({ uuid }));
