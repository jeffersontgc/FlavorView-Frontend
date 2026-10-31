import { SCAN_COPY } from './capture/scan-copy';
import type { DishScanContext } from './load-scan-page';
import { canStartNewScan, getScansLeft, resolveScanEntryState, type ScanEntryInput } from './scan-entry';
import { SCAN_ERROR_MESSAGES } from './scan-errors';
import { toScanSnapshot, type ScanSnapshot } from './scan-snapshot';

// Server side of the scan page: which screen opens first, and the data the browser script starts from

export type ScanFlowView = 'start' | 'resume' | 'processing' | 'result' | 'failed';

export type ScanFlowBootstrap = {
  dishUuid: string;
  dishName: string;
  // "Usar en el menú" asks before replacing a model the dish already shows
  hasModel: boolean;
  backHref: string;
  view: ScanFlowView;
  scan: ScanSnapshot | null;
  canRescan: boolean;
  // Why "Volver a escanear" is not offered, when it is not
  rescanBlockedMessage: string | null;
};

export type ScanFlowPlan =
  | { kind: 'blocked'; title: string; message: string }
  | { kind: 'flow'; bootstrap: ScanFlowBootstrap };

// The script reads the bootstrap from a JSON <script> with this id
export const SCAN_FLOW_DATA_ID = 'scan-flow-data';

const toEntryInput = ({ dish, quota, scans }: DishScanContext): ScanEntryInput => ({
  quota,
  scans,
  isSlotConsumed: dish.arSlotConsumed,
});

const getRescanBlockedMessage = (input: ScanEntryInput): string | null => {
  if (canStartNewScan(input)) return null;
  if (!input.quota.active) return SCAN_ERROR_MESSAGES.AR_INACTIVE;
  if (getScansLeft(input.scans) === 0) return SCAN_ERROR_MESSAGES.DISH_SCAN_LIMIT;
  return SCAN_ERROR_MESSAGES.AR_LIMIT_REACHED;
};

const buildBootstrap = (
  context: DishScanContext,
  backHref: string,
  view: ScanFlowView,
  scan: ScanSnapshot | null,
): ScanFlowBootstrap => {
  const input = toEntryInput(context);
  return {
    dishUuid: context.dish.uuid,
    dishName: context.dish.name,
    hasModel: Boolean(context.dish.modelGlbUrl),
    backHref,
    view,
    scan,
    canRescan: canStartNewScan(input),
    rescanBlockedMessage: getRescanBlockedMessage(input),
  };
};

export const buildScanFlowPlan = (context: DishScanContext, backHref: string): ScanFlowPlan => {
  const state = resolveScanEntryState(toEntryInput(context));
  switch (state.kind) {
    case 'inactive':
      return { kind: 'blocked', title: SCAN_COPY.card.title, message: SCAN_ERROR_MESSAGES.AR_INACTIVE };
    case 'dish_limit':
      return { kind: 'blocked', title: SCAN_COPY.card.title, message: SCAN_ERROR_MESSAGES.DISH_SCAN_LIMIT };
    case 'quota_limit':
      return {
        kind: 'blocked',
        title: SCAN_COPY.card.limitReached(state.used, state.limit),
        message: SCAN_ERROR_MESSAGES.AR_LIMIT_REACHED,
      };
    case 'in_progress':
      return { kind: 'flow', bootstrap: buildBootstrap(context, backHref, 'processing', toScanSnapshot(state.scan)) };
    case 'unfinished':
      return { kind: 'flow', bootstrap: buildBootstrap(context, backHref, 'resume', toScanSnapshot(state.scan)) };
    case 'ready':
      return { kind: 'flow', bootstrap: buildBootstrap(context, backHref, 'result', toScanSnapshot(state.scan)) };
    case 'failed':
      return { kind: 'flow', bootstrap: buildBootstrap(context, backHref, 'failed', toScanSnapshot(state.scan)) };
    case 'can_scan':
      return { kind: 'flow', bootstrap: buildBootstrap(context, backHref, 'start', null) };
  }
};

const SCRIPT_UNSAFE_CHARACTER = /</g;
// The JSON escape sequence (six characters), not the character itself: JSON.parse turns it back into '<'
const ESCAPED_LESS_THAN = '\\u003c';

// JSON inside a <script> tag: a dish named "</script>" must not close it
export const serializeBootstrap = (bootstrap: ScanFlowBootstrap): string =>
  JSON.stringify(bootstrap).replace(SCRIPT_UNSAFE_CHARACTER, ESCAPED_LESS_THAN);
