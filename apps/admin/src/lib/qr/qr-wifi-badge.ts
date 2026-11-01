import { LOGO_CANVAS_SIZE, LOGO_RADIUS_RATIO } from './qr-constants';

// Lucide "wifi" (24x24 viewBox), so the badge matches the panel's icons
const WIFI_ICON_PATHS = ['M12 20h.01', 'M2 8.82a15 15 0 0 1 20 0', 'M5 12.859a10 10 0 0 1 14 0', 'M8.5 16.429a5 5 0 0 1 7 0'];
const ICON_VIEWBOX = 24;
// Visual center of the glyph: the arcs span x 2-22 and y 5-20
const ICON_CENTER = { x: 12, y: 12.5 } as const;
// Share of the badge the glyph spans, and its stroke (in viewBox units, a bit bolder than the UI icon so it prints well)
const ICON_SPAN_RATIO = 0.62;
const ICON_STROKE_WIDTH = 2.4;
const ICON_COLOR = '#ffffff';

// Center of the Wi-Fi QR: the same soft-rounded square as the logo (B1), filled with the brand color and a white
// Wi-Fi glyph, so the two QRs of the card are never confused
export const drawWifiBadge = (brandColor: string): string => {
  const canvas = document.createElement('canvas');
  canvas.width = LOGO_CANVAS_SIZE;
  canvas.height = LOGO_CANVAS_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');

  context.beginPath();
  context.roundRect(0, 0, LOGO_CANVAS_SIZE, LOGO_CANVAS_SIZE, LOGO_CANVAS_SIZE * LOGO_RADIUS_RATIO);
  context.fillStyle = brandColor;
  context.fill();

  const scale = (LOGO_CANVAS_SIZE * ICON_SPAN_RATIO) / ICON_VIEWBOX;
  const half = LOGO_CANVAS_SIZE / 2;
  context.translate(half - ICON_CENTER.x * scale, half - ICON_CENTER.y * scale);
  context.scale(scale, scale);
  context.strokeStyle = ICON_COLOR;
  context.lineWidth = ICON_STROKE_WIDTH;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  WIFI_ICON_PATHS.forEach((path) => context.stroke(new Path2D(path)));
  return canvas.toDataURL('image/png');
};
