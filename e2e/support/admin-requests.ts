import { parse } from 'devalue';
import type { APIResponse, Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { DISH_PHOTO_FILE } from './paths';
import { getRuntime } from './runtime';

// Requests a signed-in owner's browser can send to the admin itself (its cookies): the BFF endpoints and the scan
// actions, exactly as the scan page's scripts send them

export type ActionName = 'scans.start' | 'scans.submit' | 'scans.apply' | 'scans.discard';

export type ScanActionOutcome =
  | { ok: true; scan: { uuid: string; status: string; photosCount: number } }
  | { ok: false; code: string; message: string };

export type ActionCall = { status: number; outcome: ScanActionOutcome | null };

const sameOriginHeaders = (): Record<string, string> => ({ origin: getRuntime().adminUrl });

const readActionOutcome = async (response: APIResponse): Promise<ScanActionOutcome | null> => {
  const text = await response.text();
  if (!response.ok() || !text) return null;
  return parse(text) as ScanActionOutcome;
};

export const callScanAction = async (page: Page, name: ActionName, input: Record<string, unknown>): Promise<ActionCall> => {
  const response = await page.request.post(`${getRuntime().adminUrl}/_actions/${name}`, {
    headers: { ...sameOriginHeaders(), accept: 'application/json', 'content-type': 'application/json' },
    data: JSON.stringify(input),
    maxRedirects: 0,
  });
  return { status: response.status(), outcome: await readActionOutcome(response) };
};

export const postPhotoToBff = (page: Page, scanUuid: string, index: number): Promise<APIResponse> =>
  page.request.post(`${getRuntime().adminUrl}/api/scans/${scanUuid}/photos`, {
    headers: sameOriginHeaders(),
    multipart: {
      photo: { name: `${index}.jpg`, mimeType: 'image/jpeg', buffer: readFileSync(DISH_PHOTO_FILE) },
      index: String(index),
      ring: 'low',
    },
    maxRedirects: 0,
  });

export const getScanStatusFromBff = (page: Page, scanUuid: string): Promise<APIResponse> =>
  page.request.get(`${getRuntime().adminUrl}/api/scans/${scanUuid}/status`, { maxRedirects: 0 });
