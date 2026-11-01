export type RestaurantImageKind = 'logo' | 'cover' | 'dishPhoto';

// `kind` of POST /uploads/images (web-be ImageUploadKind)
export type ImageUploadKind = 'logo' | 'cover' | 'dish';

export type ImageSize = { width: number; height: number };

export type RestaurantImageSpec = {
  // Short name for the legend ("Logo cuadrado")
  title: string;
  // The one size every stored image of this kind has: the upload crops and resizes to it, there is no minimum
  size: ImageSize;
  aspectLabel: string;
  uploadKind: ImageUploadKind;
  tip: string;
  // What the owner should fix when a pasted link has the wrong shape
  wrongShapeMessage: string;
};

// Single source of truth for the owner and root forms and the upload component (web-be IMAGE_UPLOAD_SIZES mirrors
// it). Chosen from the real uses in the menu: the cover is a banner of about 390 x 170 on phones and the
// 1200 x 630 share card; the logo is a rounded square of 68-104 px that also sits in the QR center and the share card;
// the dish sheet shows the photo at 4:3 and the list thumbnail crops its center
export const RESTAURANT_IMAGE_SPECS: Record<RestaurantImageKind, RestaurantImageSpec> = {
  logo: {
    title: 'Logo cuadrado',
    size: { width: 1024, height: 1024 },
    aspectLabel: '1:1',
    uploadKind: 'logo',
    tip: 'Deja un margen alrededor: las esquinas se redondean',
    wrongShapeMessage: 'El logo debería ser cuadrado',
  },
  cover: {
    title: 'Portada horizontal',
    size: { width: 1920, height: 1080 },
    aspectLabel: '16:9',
    uploadKind: 'cover',
    tip: 'En teléfonos se ve la franja del centro',
    wrongShapeMessage: 'La portada debería ser horizontal (16:9)',
  },
  dishPhoto: {
    title: 'Foto horizontal 4:3',
    size: { width: 1600, height: 1200 },
    aspectLabel: '4:3',
    uploadKind: 'dish',
    tip: 'El plato centrado, con luz natural',
    wrongShapeMessage: 'La foto debería ser horizontal (4:3)',
  },
};

// Share of the cover height a phone shows (the 39:17 banner of the menu, centered in the 16:9 image)
export const COVER_PHONE_BAND_RATIO = 16 / 9 / (39 / 17);

// The logo's rounded corners (as in the menu and the QR) and the area that never gets cut
export const LOGO_CORNER_RADIUS_RATIO = 0.26;
export const LOGO_SAFE_AREA_RATIO = 0.8;

export const formatImageSize = ({ width, height }: ImageSize): string => `${width} × ${height} px`;

export const getImageAspectRatio = (kind: RestaurantImageKind): number => {
  const { width, height } = RESTAURANT_IMAGE_SPECS[kind].size;
  return width / height;
};

export const buildImageSpecLegend = (kind: RestaurantImageKind): string => {
  const { size, aspectLabel } = RESTAURANT_IMAGE_SPECS[kind];
  return `Se guarda en ${formatImageSize(size)} (${aspectLabel}). Recorta la foto para elegir qué se ve.`;
};
