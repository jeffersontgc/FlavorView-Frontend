import { describe, expect, it } from 'vitest';
import { createByteCache } from './image-cache';

type Result = { ok: boolean; bytes: number };

const createTestCache = (now: () => number = () => 0) =>
  createByteCache<Result>({ maxBytes: 100, ttlMs: 1000, sizeOf: ({ bytes }) => bytes, shouldKeep: ({ ok }) => ok, now });

const countingCreate = (result: Result) => {
  let calls = 0;
  return {
    create: async (): Promise<Result> => {
      calls++;
      return result;
    },
    readCalls: () => calls,
  };
};

describe('image cache', () => {
  it('computes once and serves the kept result afterwards', async () => {
    const cache = createTestCache();
    const counter = countingCreate({ ok: true, bytes: 10 });
    await cache.getOrCreate('a', counter.create);
    await cache.getOrCreate('a', counter.create);
    expect(counter.readCalls()).toBe(1);
  });

  it('shares one computation between concurrent requests', async () => {
    const cache = createTestCache();
    const counter = countingCreate({ ok: true, bytes: 10 });
    await Promise.all([cache.getOrCreate('a', counter.create), cache.getOrCreate('a', counter.create)]);
    expect(counter.readCalls()).toBe(1);
  });

  it('does not keep failures', async () => {
    const cache = createTestCache();
    const counter = countingCreate({ ok: false, bytes: 0 });
    await cache.getOrCreate('a', counter.create);
    await cache.getOrCreate('a', counter.create);
    expect(counter.readCalls()).toBe(2);
  });

  it('drops the least recently used entries past the byte budget', async () => {
    const cache = createTestCache();
    const first = countingCreate({ ok: true, bytes: 60 });
    const second = countingCreate({ ok: true, bytes: 60 });
    await cache.getOrCreate('first', first.create);
    await cache.getOrCreate('second', second.create);
    await cache.getOrCreate('second', second.create);
    await cache.getOrCreate('first', first.create);
    expect(second.readCalls()).toBe(1);
    expect(first.readCalls()).toBe(2);
  });

  it('expires entries, so an image replaced at the same URL shows up again', async () => {
    let nowMs = 0;
    const cache = createTestCache(() => nowMs);
    const counter = countingCreate({ ok: true, bytes: 10 });
    await cache.getOrCreate('a', counter.create);
    nowMs = 1001;
    await cache.getOrCreate('a', counter.create);
    expect(counter.readCalls()).toBe(2);
  });
});
