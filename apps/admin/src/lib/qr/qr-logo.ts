import { LOGO_CANVAS_SIZE, LOGO_RADIUS_RATIO } from './qr-constants';

const loadImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    // Without CORS the canvas would be tainted and the QR could not be exported
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The logo could not be loaded'));
    image.src = url;
  });

// Draws the logo cropped to fill a square with rounded corners (radius 12% of its side)
const drawRoundedLogo = (image: HTMLImageElement): string => {
  const canvas = document.createElement('canvas');
  canvas.width = LOGO_CANVAS_SIZE;
  canvas.height = LOGO_CANVAS_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');

  context.beginPath();
  context.roundRect(0, 0, LOGO_CANVAS_SIZE, LOGO_CANVAS_SIZE, LOGO_CANVAS_SIZE * LOGO_RADIUS_RATIO);
  context.clip();

  const sourceSide = Math.min(image.naturalWidth, image.naturalHeight);
  const sourceX = (image.naturalWidth - sourceSide) / 2;
  const sourceY = (image.naturalHeight - sourceSide) / 2;
  context.drawImage(image, sourceX, sourceY, sourceSide, sourceSide, 0, 0, LOGO_CANVAS_SIZE, LOGO_CANVAS_SIZE);
  return canvas.toDataURL('image/png');
};

// Resolves to undefined when there is no logo or it fails (CORS, 404, corrupt): the QR then renders without it
export const prepareLogo = async (logoUrl: string | null | undefined): Promise<string | undefined> => {
  if (!logoUrl) return undefined;
  try {
    return drawRoundedLogo(await loadImage(logoUrl));
  } catch {
    return undefined;
  }
};
