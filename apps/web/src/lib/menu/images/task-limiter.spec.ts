import { describe, expect, it } from 'vitest';
import { createTaskLimiter } from './task-limiter';

const createDeferred = () => {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

describe('task limiter', () => {
  it('never runs more tasks at once than allowed, and runs the waiting ones in order', async () => {
    const limit = createTaskLimiter(2);
    const gates = [createDeferred(), createDeferred(), createDeferred()];
    const started: number[] = [];
    let running = 0;
    let maxRunning = 0;
    const tasks = gates.map((gate, index) =>
      limit(async () => {
        started.push(index);
        running++;
        maxRunning = Math.max(maxRunning, running);
        await gate.promise;
        running--;
        return index;
      }),
    );

    await Promise.resolve();
    expect(started).toEqual([0, 1]);
    gates[0]?.resolve();
    await tasks[0];
    await Promise.resolve();
    expect(started).toEqual([0, 1, 2]);
    gates[1]?.resolve();
    gates[2]?.resolve();
    expect(await Promise.all(tasks)).toEqual([0, 1, 2]);
    expect(maxRunning).toBe(2);
  });

  it('frees the slot when a task fails', async () => {
    const limit = createTaskLimiter(1);
    await expect(limit(() => Promise.reject(new Error('broken image')))).rejects.toThrow('broken image');
    expect(await limit(async () => 'next')).toBe('next');
  });
});
