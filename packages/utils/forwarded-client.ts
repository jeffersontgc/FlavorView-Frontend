import { AsyncLocalStorage } from 'node:async_hooks';

// Server only. Every API call made while handling one browser request carries that browser's IP, so the API
// rate-limits the end user instead of this server. The shared secret is what makes the API trust the header

export const INTERNAL_CALL_HEADERS = {
  SECRET: 'x-fv-internal',
  FORWARDED_FOR: 'x-forwarded-for',
} as const;

export type ForwardedClient = { clientIp: string; internalSecret: string };

const currentClient = new AsyncLocalStorage<ForwardedClient>();

// The client of the request being handled, when the secret is configured and the address is known
export const buildForwardedClient = (
  readClientAddress: () => string,
  internalSecret: string | undefined,
): ForwardedClient | undefined => {
  if (!internalSecret) return undefined;
  try {
    const clientIp = readClientAddress().trim();
    return clientIp ? { clientIp, internalSecret } : undefined;
  } catch {
    // The adapter could not tell the address (e.g. prerendering): the API sees this server's IP
    return undefined;
  }
};

// Runs the request handling with its client in scope; without one it just runs
export const runForClient = <T>(client: ForwardedClient | undefined, work: () => T): T =>
  client ? currentClient.run(client, work) : work();

// Headers for an API call made now: empty outside a request with a forwarded client
export const buildForwardingHeaders = (): Record<string, string> => {
  const client = currentClient.getStore();
  if (!client) return {};
  return {
    [INTERNAL_CALL_HEADERS.SECRET]: client.internalSecret,
    [INTERNAL_CALL_HEADERS.FORWARDED_FOR]: client.clientIp,
  };
};
