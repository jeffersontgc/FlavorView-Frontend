import type { APIRoute } from 'astro';
import { respondWithShareCard } from '../../../../lib/menu/og/share-card-service';

// og:image of a shared dish link: /og/menu/<slug>/<dish>.jpg?v=<version> (1200×630 JPEG)
export const prerender = false;

export const GET: APIRoute = ({ params, clientAddress }) =>
  respondWithShareCard({ menuSlug: params.slug ?? '', dishSlug: params.dish ?? null, readClientAddress: () => clientAddress });
