// Runs at most `maxConcurrent` tasks at once; the rest wait their turn in order.
// The image endpoint needs it because sharp works on Node's small libuv thread pool (4 threads by default), which
// also reads the static files and resolves DNS: a burst of resizes must never hold all of it, or the page's CSS and
// scripts wait behind the photos.

export type TaskLimiter = <Result>(task: () => Promise<Result>) => Promise<Result>;

export const createTaskLimiter = (maxConcurrent: number): TaskLimiter => {
  let running = 0;
  const waiting: (() => void)[] = [];

  const acquire = (): Promise<void> => {
    if (running < maxConcurrent) {
      running++;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      waiting.push(() => {
        running++;
        resolve();
      });
    });
  };

  const release = (): void => {
    running--;
    waiting.shift()?.();
  };

  return async (task) => {
    await acquire();
    try {
      return await task();
    } finally {
      release();
    }
  };
};
