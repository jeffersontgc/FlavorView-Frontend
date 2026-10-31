// Test helpers only: runs an inline <head> script (splash-gate.js, currency-gate.js) against fake browser globals

export type FakeStorage = Storage & { entries: Map<string, string> };

export const createFakeStorage = (initial: Record<string, string> = {}, { isBlocked = false } = {}): FakeStorage => {
  const entries = new Map(Object.entries(initial));
  const guard = (): void => {
    if (isBlocked) throw new DOMException('Blocked', 'SecurityError');
  };
  return {
    entries,
    get length() {
      return entries.size;
    },
    clear: () => entries.clear(),
    key: (index: number) => Array.from(entries.keys())[index] ?? null,
    getItem: (key: string) => {
      guard();
      return entries.get(key) ?? null;
    },
    setItem: (key: string, value: string) => {
      guard();
      entries.set(key, value);
    },
    removeItem: (key: string) => {
      entries.delete(key);
    },
  };
};

export type FakeRoot = {
  attributes: Map<string, string>;
  getAttribute: (name: string) => string | null;
  setAttribute: (name: string, value: string) => void;
  removeAttribute: (name: string) => void;
};

export const createFakeRoot = (attributes: Record<string, string> = {}): FakeRoot => {
  const map = new Map(Object.entries(attributes));
  return {
    attributes: map,
    getAttribute: (name) => map.get(name) ?? null,
    setAttribute: (name, value) => map.set(name, value),
    removeAttribute: (name) => map.delete(name),
  };
};

// Frame and clock of the page, for scripts that wait for the first paint (splash-paint.js)
export type FakeFrameClock = {
  requestAnimationFrame: (callback: () => void) => number;
  performance: { now: () => number; mark: (name: string) => void };
  marks: string[];
  // Runs the pending frame callbacks at that navigation time
  runFrame: (nowMs: number) => void;
};

export const createFakeFrameClock = (): FakeFrameClock => {
  let callbacks: (() => void)[] = [];
  let currentMs = 0;
  const marks: string[] = [];
  return {
    marks,
    requestAnimationFrame: (callback) => callbacks.push(callback),
    performance: { now: () => currentMs, mark: (name) => marks.push(name) },
    runFrame: (nowMs) => {
      currentMs = nowMs;
      const pending = callbacks;
      callbacks = [];
      pending.forEach((callback) => callback());
    },
  };
};

// The script reads `document.currentScript.dataset` and `document.documentElement` (and may look for elements)
export const runGateScript = (
  source: string,
  { dataset, root, sessionStorage, localStorage, frameClock, querySelector = () => null }: {
    dataset: Record<string, string>;
    root: FakeRoot;
    sessionStorage?: Storage;
    localStorage?: Storage;
    frameClock?: FakeFrameClock;
    querySelector?: (selector: string) => unknown;
  },
): void => {
  const fakeDocument = { currentScript: { dataset }, documentElement: root, querySelector };
  const run = new Function('document', 'sessionStorage', 'localStorage', 'requestAnimationFrame', 'performance', source) as (
    document: unknown,
    sessionStorage: Storage | undefined,
    localStorage: Storage | undefined,
    requestAnimationFrame: FakeFrameClock['requestAnimationFrame'] | undefined,
    performance: FakeFrameClock['performance'] | undefined,
  ) => void;
  run(fakeDocument, sessionStorage, localStorage, frameClock?.requestAnimationFrame, frameClock?.performance);
};
