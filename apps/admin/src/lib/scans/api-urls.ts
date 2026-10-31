import { FLAVORVIEW_API_URL } from 'astro:env/server';

// FLAVORVIEW_API_URL points at the GraphQL endpoint; the REST routes hang from the same host
export const buildScanPhotosUrl = (scanUuid: string): URL => new URL(`/dish-scans/${scanUuid}/photos`, FLAVORVIEW_API_URL);
