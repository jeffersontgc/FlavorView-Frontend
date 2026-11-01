export type RestaurantImageKind = 'logo' | 'cover' | 'dishPhoto';

export type ImageSize = { width: number; height: number };

export type RestaurantImageSpec = {
  // Short name for the legend ("Logo cuadrado")
  title: string;
  recommended: ImageSize;
  minimum: ImageSize;
  // Accepted width / height range (a square logo is 1 to 1; the cover goes from 16:9 to 2:1)
  minAspectRatio: number;
  maxAspectRatio: number;
  formatsLabel: string;
  maxSizeMb: number;
  tip: string;
  // What the owner should fix when the shape is wrong
  wrongShapeMessage: string;
};

// Single source of truth for the owner and root forms. Chosen from the real uses in the menu:
// the cover is a banner of about 390 x 170 on phones and the 1200 x 630 share card; the logo is a rounded
// square of 68-104 px that also sits in the QR center and the share card
export const RESTAURANT_IMAGE_SPECS: Record<RestaurantImageKind, RestaurantImageSpec> = {
  logo: {
    title: 'Logo cuadrado',
    recommended: { width: 1024, height: 1024 },
    minimum: { width: 512, height: 512 },
    minAspectRatio: 1,
    maxAspectRatio: 1,
    formatsLabel: 'PNG/SVG/JPG',
    maxSizeMb: 1,
    tip: 'deja un margen alrededor',
    wrongShapeMessage: 'El logo debería ser cuadrado',
  },
  cover: {
    title: 'Portada horizontal',
    recommended: { width: 1920, height: 1080 },
    minimum: { width: 1200, height: 630 },
    minAspectRatio: 16 / 9,
    maxAspectRatio: 2,
    formatsLabel: 'JPG/WebP',
    maxSizeMb: 2,
    tip: 'el centro de la foto es lo que siempre se ve',
    wrongShapeMessage: 'La portada debería ser horizontal (16:9)',
  },
  // The dish sheet shows the photo floating at about 4:3; the list thumbnail crops its center
  dishPhoto: {
    title: 'Foto horizontal 4:3',
    recommended: { width: 1600, height: 1200 },
    minimum: { width: 800, height: 600 },
    minAspectRatio: 4 / 3,
    maxAspectRatio: 4 / 3,
    formatsLabel: 'JPG/WebP',
    maxSizeMb: 2,
    tip: 'el plato centrado, con luz natural',
    wrongShapeMessage: 'La foto debería ser horizontal (4:3)',
  },
};

export const formatImageSize = ({ width, height }: ImageSize): string => `${width} × ${height} px`;

export const buildImageSpecLegend = (kind: RestaurantImageKind): string => {
  const { title, recommended, minimum, formatsLabel, maxSizeMb, tip } = RESTAURANT_IMAGE_SPECS[kind];
  return `${title} · Recomendado ${formatImageSize(recommended)} (mínimo ${minimum.width} × ${minimum.height}) · ${formatsLabel} · máx. ${maxSizeMb} MB · ${tip}`;
};
