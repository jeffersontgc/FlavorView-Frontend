import { describe, expect, it } from 'vitest';
import { SCAN_COPY } from './capture/scan-copy';
import { SCAN_ERROR_MESSAGES } from './scan-errors';
import { buildScanFlowPlan, serializeBootstrap, type ScanFlowBootstrap, type ScanFlowPlan } from './scan-flow-plan';
import { ACTIVE_QUOTA, buildScan, buildScanContext } from './scan.test-helper';

const BACK_HREF = '/menu?plato=7d6c5b4a-3f2e-4d1c-9b0a-8f7e6d5c4b3a';
const FULL_QUOTA = { active: true, limit: 2, used: 2, remaining: 0 };

const bootstrapOf = (plan: ScanFlowPlan): ScanFlowBootstrap => {
  if (plan.kind !== 'flow') throw new Error(`expected a flow plan, got ${plan.kind}`);
  return plan.bootstrap;
};

describe('buildScanFlowPlan', () => {
  it.each([
    ['QUEUED', 'processing'],
    ['PROCESSING', 'processing'],
    ['OPTIMIZING', 'processing'],
    ['CAPTURING', 'resume'],
    ['UPLOADING', 'resume'],
    ['READY', 'result'],
    ['FAILED', 'failed'],
  ] as const)('opens a %s scan on the %s view', (status, view) => {
    const plan = buildScanFlowPlan(buildScanContext({ scans: [buildScan(status)] }), BACK_HREF);

    expect(bootstrapOf(plan).view).toBe(view);
  });

  it('starts fresh with no scan', () => {
    expect(bootstrapOf(buildScanFlowPlan(buildScanContext(), BACK_HREF))).toMatchObject({
      view: 'start',
      scan: null,
      canRescan: true,
      rescanBlockedMessage: null,
      backHref: BACK_HREF,
    });
  });

  it('blocks the page when 3D is inactive, the dish is out of scans or the quota is full', () => {
    const inactive = buildScanFlowPlan(buildScanContext({ quota: { ...ACTIVE_QUOTA, active: false } }), BACK_HREF);
    const sentThrice = [buildScan('DISCARDED'), buildScan('DISCARDED'), buildScan('DISCARDED')];
    const dishLimit = buildScanFlowPlan(buildScanContext({ scans: sentThrice }), BACK_HREF);
    const quotaLimit = buildScanFlowPlan(buildScanContext({ quota: FULL_QUOTA }), BACK_HREF);

    expect(inactive).toEqual({ kind: 'blocked', title: SCAN_COPY.card.title, message: SCAN_ERROR_MESSAGES.AR_INACTIVE });
    expect(dishLimit).toMatchObject({ kind: 'blocked', message: SCAN_ERROR_MESSAGES.DISH_SCAN_LIMIT });
    expect(quotaLimit).toEqual({ kind: 'blocked', title: SCAN_COPY.card.limitReached(2, 2), message: SCAN_ERROR_MESSAGES.AR_LIMIT_REACHED });
  });

  it('explains why a ready scan cannot be redone', () => {
    const scans = [buildScan('READY'), buildScan('FAILED'), buildScan('FAILED')];
    const bootstrap = bootstrapOf(buildScanFlowPlan(buildScanContext({ scans }), BACK_HREF));

    expect(bootstrap).toMatchObject({ view: 'result', canRescan: false, rescanBlockedMessage: SCAN_ERROR_MESSAGES.DISH_SCAN_LIMIT });
  });

  it('says the quota blocks a rescan for a dish without a slot', () => {
    const context = buildScanContext({ scans: [buildScan('FAILED')], quota: FULL_QUOTA });

    expect(bootstrapOf(buildScanFlowPlan(context, BACK_HREF)).rescanBlockedMessage).toBe(SCAN_ERROR_MESSAGES.AR_LIMIT_REACHED);
  });

  it('passes only the slim scan fields to the browser', () => {
    const scan = buildScan('READY', { glbUrl: 'https://cdn.example.com/m.glb' });
    const context = buildScanContext({ scans: [scan] }, { modelGlbUrl: 'https://cdn.example.com/old.glb' });
    const bootstrap = bootstrapOf(buildScanFlowPlan(context, BACK_HREF));

    expect(Object.keys(bootstrap.scan ?? {}).sort()).toEqual(['failureReason', 'glbUrl', 'photosCount', 'sizeBytes', 'stage', 'status', 'usdzUrl', 'uuid']);
    expect(bootstrap.hasModel).toBe(true);
  });
});

describe('serializeBootstrap (XSS regression)', () => {
  const HOSTILE_NAME = '</script><script>alert(1)</script><!--';

  it('escapes a dish name that tries to close the JSON <script> tag, and round-trips it', () => {
    const bootstrap = bootstrapOf(buildScanFlowPlan(buildScanContext({}, { name: HOSTILE_NAME }), BACK_HREF));

    const payload = serializeBootstrap(bootstrap);

    expect(payload).not.toContain('<');
    expect(payload.toLowerCase()).not.toContain('</script');
    expect((JSON.parse(payload) as ScanFlowBootstrap).dishName).toBe(HOSTILE_NAME);
  });
});
