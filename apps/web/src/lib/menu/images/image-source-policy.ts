import { BlockList, isIP } from 'node:net';

// Which image URLs the server may download to resize. Owners paste any https URL, so this is the SSRF guard: never
// an internal name or address (loopback, private, link-local, cloud metadata...). Hostnames are checked again when
// they resolve (image-fetch.ts), so a public name pointing at an internal address is refused too.
// Our own storage (FLAVORVIEW_FILES_URL) is trusted as configured, http included, for development.

export type ImageSourceKind = 'storage' | 'remote';

const BLOCKED_HOSTNAMES = new Set(['localhost', 'metadata', 'metadata.google.internal']);
const BLOCKED_HOSTNAME_SUFFIXES = ['.localhost', '.internal', '.local', '.home.arpa'];

// Not reachable on the public internet, or reserved (RFC 6890 and friends)
const BLOCKED_IPV4_SUBNETS: readonly [string, number][] = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
];

// NAT64 and 6to4 addresses can carry an internal IPv4 address: refused as a whole. IPv4-mapped addresses
// (::ffff:a.b.c.d) need no rule: BlockList checks them against the IPv4 rules (and a mapped-range rule would also
// catch every plain IPv4 address)
const BLOCKED_IPV6_SUBNETS: readonly [string, number][] = [
  ['::', 128],
  ['::1', 128],
  ['64:ff9b::', 96],
  ['64:ff9b:1::', 48],
  ['100::', 64],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['fc00::', 7],
  ['fe80::', 10],
  ['fec0::', 10],
  ['ff00::', 8],
];

const buildBlockList = (): BlockList => {
  const blockList = new BlockList();
  BLOCKED_IPV4_SUBNETS.forEach(([network, prefix]) => blockList.addSubnet(network, prefix, 'ipv4'));
  BLOCKED_IPV6_SUBNETS.forEach(([network, prefix]) => blockList.addSubnet(network, prefix, 'ipv6'));
  return blockList;
};

const internalAddresses = buildBlockList();

const IPV6_LITERAL_BRACKETS = /^\[|\]$/g;

export const isPublicIpAddress = (address: string): boolean => {
  const family = isIP(address);
  if (family === 0) return false;
  return !internalAddresses.check(address, family === 4 ? 'ipv4' : 'ipv6');
};

// `hostname` as URL gives it: lower case, IPv6 in brackets, numeric IPv4 forms already normalised
export const isInternalHostname = (hostname: string): boolean => {
  const host = hostname.replace(IPV6_LITERAL_BRACKETS, '').replace(/\.$/, '');
  if (isIP(host) !== 0) return !isPublicIpAddress(host);
  return BLOCKED_HOSTNAMES.has(host) || BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => host.endsWith(suffix));
};

const isUnderBaseUrl = (url: URL, baseUrl: URL): boolean => {
  const basePath = baseUrl.pathname.endsWith('/') ? baseUrl.pathname : `${baseUrl.pathname}/`;
  return url.origin === baseUrl.origin && url.pathname.startsWith(basePath);
};

export const classifyImageSource = (src: string, storageBaseUrl: string | null): ImageSourceKind | null => {
  if (!URL.canParse(src)) return null;
  const url = new URL(src);
  if (url.username || url.password) return null;
  if (storageBaseUrl && URL.canParse(storageBaseUrl) && isUnderBaseUrl(url, new URL(storageBaseUrl))) return 'storage';
  if (url.protocol !== 'https:') return null;
  return isInternalHostname(url.hostname) ? null : 'remote';
};
