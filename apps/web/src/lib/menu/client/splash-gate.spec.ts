import { describe, expect, it } from 'vitest';
import { createFakeRoot, createFakeStorage, runGateScript } from './gate-script.test-utils';
import splashGateSource from './splash-gate.js?raw';

const SPLASH_KEY = 'fv-splash:la-casona';

describe('splash gate (inline head script)', () => {
  it('turns the splash on for the first load of the restaurant in the session, and remembers it', () => {
    const root = createFakeRoot();
    const sessionStorage = createFakeStorage();
    runGateScript(splashGateSource, { dataset: { splashKey: SPLASH_KEY }, root, sessionStorage });
    expect(root.attributes.get('data-splash')).toBe('on');
    expect(root.attributes.has('data-js')).toBe(true);
    expect(sessionStorage.entries.get(SPLASH_KEY)).toBe('1');
  });

  it('skips the splash on later loads of the same session', () => {
    const root = createFakeRoot();
    const sessionStorage = createFakeStorage({ [SPLASH_KEY]: '1' });
    runGateScript(splashGateSource, { dataset: { splashKey: SPLASH_KEY }, root, sessionStorage });
    expect(root.attributes.has('data-splash')).toBe(false);
    expect(root.attributes.has('data-js')).toBe(true);
  });

  it('still shows it for another restaurant', () => {
    const root = createFakeRoot();
    const sessionStorage = createFakeStorage({ 'fv-splash:otro': '1' });
    runGateScript(splashGateSource, { dataset: { splashKey: SPLASH_KEY }, root, sessionStorage });
    expect(root.attributes.get('data-splash')).toBe('on');
  });

  it('shows no splash without a key (status pages, deep links) or with blocked storage', () => {
    const withoutKey = createFakeRoot();
    runGateScript(splashGateSource, { dataset: {}, root: withoutKey, sessionStorage: createFakeStorage() });
    expect(withoutKey.attributes.has('data-splash')).toBe(false);
    expect(withoutKey.attributes.has('data-js')).toBe(true);

    const blocked = createFakeRoot();
    runGateScript(splashGateSource, {
      dataset: { splashKey: SPLASH_KEY },
      root: blocked,
      sessionStorage: createFakeStorage({}, { isBlocked: true }),
    });
    expect(blocked.attributes.has('data-splash')).toBe(false);
  });
});
