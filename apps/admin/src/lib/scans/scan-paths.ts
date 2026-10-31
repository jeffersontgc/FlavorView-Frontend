// Routes of the scan flow. Pure: shared by the pages, the inspector card and the browser scripts

export const SCAN_PAGE_PREFIX = '/menu/escanear';

export const buildScanPagePath = (dishUuid: string): string => `${SCAN_PAGE_PREFIX}/${encodeURIComponent(dishUuid)}`;

export const buildScanStatusPath = (scanUuid: string): string => `/api/scans/${encodeURIComponent(scanUuid)}/status`;
