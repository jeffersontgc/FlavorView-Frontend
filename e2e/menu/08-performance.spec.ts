import { devices, type Browser, type Page } from '@playwright/test';
import { emulateSlow4g, isChromium } from './support/menu-page';
import type { SeededMenu } from './support/menu-seed';
import { SPLASH_STORAGE_PREFIX, expect, test } from './support/menu-test';

// Budgets on 4G emulation (Lighthouse "Slow 4G", plus a 4x slower CPU on Chromium, a Moto G-class phone):
// LCP < 2.5 s and CLS < 0.1, read with PerformanceObserver. Each visit is sampled 3 times in fresh contexts (cold
// cache) and the median LCP / worst CLS is asserted, so a busy test machine does not decide the result.
// WebKit has neither network bandwidth nor CPU throttling in Playwright and no layout-shift entries, so its numbers
// are reported only; the budgets are asserted on Chromium.

const LCP_BUDGET_MS = 2500;
const CLS_BUDGET = 0.1;
const CPU_SLOWDOWN = 4;
const SAMPLES = 3;
// Time for late shifts and the last LCP candidate after the load event
const SETTLE_MS = 3000;

type Visit = 'first visit (splash)' | 'returning visit';
type WebVitals = { lcpMs: number | null; lcpElement: string | null; cls: number | null };

const observeWebVitals = (): void => {
  const vitals: { lcpMs: number | null; lcpElement: string | null; cls: number | null } = { lcpMs: null, lcpElement: null, cls: null };
  Object.assign(window, { __vitals: vitals });
  const observe = (type: string, onEntries: (entries: PerformanceEntry[]) => void): void => {
    if (!PerformanceObserver.supportedEntryTypes?.includes(type)) return;
    new PerformanceObserver((list) => onEntries(list.getEntries())).observe({ type, buffered: true });
  };
  observe('largest-contentful-paint', (entries) => {
    const last = entries.at(-1) as (PerformanceEntry & { element: Element | null; url: string }) | undefined;
    if (!last) return;
    vitals.lcpMs = last.startTime;
    // Which paint it was, for the report: the image URL, or tag and class
    vitals.lcpElement = last.url || `${last.element?.tagName.toLowerCase() ?? '?'}.${last.element?.className ?? ''}`;
  });
  vitals.cls = PerformanceObserver.supportedEntryTypes?.includes('layout-shift') ? 0 : null;
  observe('layout-shift', (entries) => {
    for (const entry of entries as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
      if (!entry.hadRecentInput) vitals.cls = (vitals.cls ?? 0) + entry.value;
    }
  });
};

const median = (values: number[]): number => {
  const sorted = [...values].sort((first, second) => first - second);
  return sorted[Math.floor(sorted.length / 2)] ?? Number.NaN;
};

const measureColdVisit = async (browser: Browser, page: Page, url: string, menu: SeededMenu, visit: Visit): Promise<WebVitals> => {
  const { defaultBrowserType: _browserType, ...device } = isChromium(page) ? devices['Pixel 7'] : devices['iPhone 14'];
  const context = await browser.newContext({ ...device, locale: 'es-NI' });
  try {
    const samplePage = await context.newPage();
    if (visit === 'returning visit') {
      await samplePage.addInitScript((storageKey) => window.sessionStorage.setItem(storageKey, '1'), `${SPLASH_STORAGE_PREFIX}${menu.slug}`);
    }
    await emulateSlow4g(samplePage, context);
    if (isChromium(samplePage)) {
      const session = await context.newCDPSession(samplePage);
      await session.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
    }
    await samplePage.addInitScript(observeWebVitals);
    await samplePage.goto(url, { waitUntil: 'load' });
    await samplePage.waitForTimeout(SETTLE_MS);
    return await samplePage.evaluate(() => (window as unknown as { __vitals: WebVitals }).__vitals);
  } finally {
    await context.close();
  }
};

test.describe('performance on 4G', () => {
  for (const visit of ['first visit (splash)', 'returning visit'] as const) {
    test(`LCP and CLS within budget: ${visit}`, async ({ browser, page, menus, menuUrl }, testInfo) => {
      test.setTimeout(120_000);
      const samples: WebVitals[] = [];
      for (let sample = 0; sample < SAMPLES; sample++) {
        samples.push(await measureColdVisit(browser, page, menuUrl(menus.carta), menus.carta, visit));
      }

      const lcpValues = samples.map(({ lcpMs }) => lcpMs).filter((value): value is number => value !== null);
      const clsValues = samples.map(({ cls }) => cls).filter((value): value is number => value !== null);
      const medianLcpMs = lcpValues.length > 0 ? median(lcpValues) : null;
      const worstCls = clsValues.length > 0 ? Math.max(...clsValues) : null;
      const summary = {
        project: testInfo.project.name,
        visit,
        lcpSamplesMs: lcpValues.map(Math.round),
        medianLcpMs: medianLcpMs === null ? null : Math.round(medianLcpMs),
        lcpElement: samples.at(-1)?.lcpElement ?? null,
        clsSamples: clsValues.map((value) => Number(value.toFixed(4))),
        worstCls,
      };
      testInfo.annotations.push({ type: 'web-vitals', description: JSON.stringify(summary) });
      // Printed on purpose: the run log is where the report reads the numbers from
      console.log(`[web-vitals] ${JSON.stringify(summary)}`);

      if (worstCls !== null) expect(worstCls).toBeLessThan(CLS_BUDGET);
      if (isChromium(page)) {
        expect(medianLcpMs).not.toBeNull();
        expect(medianLcpMs ?? Infinity).toBeLessThan(LCP_BUDGET_MS);
      }
    });
  }
});
