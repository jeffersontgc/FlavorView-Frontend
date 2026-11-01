import { SHARE_IMAGE_HEIGHT, SHARE_IMAGE_WIDTH } from '../seo/seo-constants';
import {
  CARD_FONT_DISPLAY,
  CARD_FONT_TEXT,
  CARD_INK,
  CARD_INK_SOFT,
  CARD_PAPER,
  CARD_WHITE,
  DISH_CARD_3D_BADGE,
  DISH_CARD_ACTION,
  MENU_CARD_ACTION,
  MENU_CARD_EYEBROW,
} from './share-card-constants';

// The layout of the share cards, as the element tree satori draws (flexbox only, every size in px). Pure: the photos
// arrive already downloaded and cut, as data URLs, or null when there is none (or it failed): the card then uses the
// brand color in their place.

export type MenuCardData = {
  kind: 'menu';
  name: string;
  place: string;
  initial: string;
  brandColor: string;
  // Text on the brand color: white, or the ink for a light brand
  brandInk: string;
  coverDataUrl: string | null;
  logoDataUrl: string | null;
};

export type DishCardData = {
  kind: 'dish';
  dishName: string;
  price: string;
  restaurantName: string;
  place: string;
  initial: string;
  // Shown large in place of the photo when there is no logo either
  dishInitial: string;
  brandColor: string;
  brandInk: string;
  // Brand-colored text on the paper (the price): the brand, or the ink for a light brand
  brandText: string;
  hasModel: boolean;
  photoDataUrl: string | null;
  logoDataUrl: string | null;
};

export type ShareCardData = MenuCardData | DishCardData;

type CardStyle = Record<string, string | number>;
export type CardElement = { type: string; props: { style?: CardStyle; src?: string; children?: CardChild | CardChild[] } };
type CardChild = CardElement | string | null;

const element = (type: string, style: CardStyle, children?: CardChild | CardChild[]): CardElement => ({
  type,
  props: { style, children },
});

const box = (style: CardStyle, children?: CardChild | CardChild[]): CardElement => element('div', { display: 'flex', ...style }, children);

const image = (src: string, style: CardStyle): CardElement => ({ type: 'img', props: { src, style } });

const CARD_PADDING = 64;
const LOGO_SIZE = 148;
const LOGO_RADIUS = 36;
const DISH_PANEL_WIDTH = 600;
// satori sizes boxes without their padding: the text column is the rest of the card minus its own padding
const DISH_PANEL_PADDING_Y = 56;
const DISH_PANEL_PADDING_RIGHT = 56;
const DISH_TEXT_WIDTH = SHARE_IMAGE_WIDTH - DISH_PANEL_WIDTH - CARD_PADDING - DISH_PANEL_PADDING_RIGHT;
const FULL_SIZE: CardStyle = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' };
// Name sizes by length: short names large, long ones smaller over two lines
const NAME_SIZE_STEPS: readonly { maxLength: number; fontSize: number }[] = [
  { maxLength: 12, fontSize: 84 },
  { maxLength: 18, fontSize: 74 },
  { maxLength: 26, fontSize: 64 },
  { maxLength: 36, fontSize: 56 },
];
const LONG_NAME_FONT_SIZE = 48;
const DISH_NAME_SIZE_STEPS: readonly { maxLength: number; fontSize: number }[] = [
  { maxLength: 14, fontSize: 72 },
  { maxLength: 24, fontSize: 62 },
  { maxLength: 40, fontSize: 52 },
];
const LONG_DISH_NAME_FONT_SIZE = 44;
const NAME_LINES = 2;
// Size of the initial inside its square
const INITIAL_SIZE_SHARE = 0.46;
// Shadows: deeper over a photo, soft on the paper
const PHOTO_SHADOW = '0 10px 30px rgba(0, 0, 0, 0.25)';
const PAPER_SHADOW = '0 6px 18px rgba(31, 26, 22, 0.14)';
const DISH_NAME_LINES = 3;

export const pickFontSize = (
  text: string,
  steps: readonly { maxLength: number; fontSize: number }[],
  longTextSize: number,
): number => {
  const length = Array.from(text).length;
  return steps.find((step) => length <= step.maxLength)?.fontSize ?? longTextSize;
};

const clampedText = (text: string, style: CardStyle, lines: number): CardElement =>
  element('div', { display: 'block', lineClamp: lines, overflow: 'hidden', ...style }, text);

// lucide arrow-right, drawn as an SVG data URL (satori has no icon fonts)
const buildArrowIcon = (color: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`,
  )}`;

// lucide box (the 3D mark of the menu rows)
const buildBoxIcon = (color: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>`,
  )}`;

const actionPill = (label: string, background: string, color: string, shadow: string): CardElement =>
  box(
    {
      alignItems: 'center',
      gap: 14,
      padding: '18px 30px 18px 34px',
      borderRadius: 999,
      background,
      color,
      fontFamily: CARD_FONT_TEXT,
      fontWeight: 600,
      fontSize: 28,
      boxShadow: shadow,
    },
    [label, image(buildArrowIcon(color), { width: 28, height: 28 })],
  );

// The logo in its rounded frame, or the initial on the brand color (as the menu cover does)
type BadgeData = { logoDataUrl: string | null; initial: string; brandColor: string; brandInk: string };
type BadgeFrame = { size: number; radius: number; color: string; shadow: string };

const logoBadge = (data: BadgeData, { size, radius, color: frame, shadow }: BadgeFrame): CardElement =>
  data.logoDataUrl
    ? box({ width: size, height: size, borderRadius: radius, border: `6px solid ${frame}`, background: frame, overflow: 'hidden', flexShrink: 0, boxShadow: shadow }, [
        image(data.logoDataUrl, { width: '100%', height: '100%', objectFit: 'cover' }),
      ])
    : box(
        {
          width: size,
          height: size,
          borderRadius: radius,
          border: `6px solid ${frame}`,
          background: data.brandColor,
          color: data.brandInk,
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: CARD_FONT_DISPLAY,
          fontWeight: 600,
          fontSize: Math.round(size * INITIAL_SIZE_SHARE),
          flexShrink: 0,
          boxShadow: shadow,
        },
        data.initial,
      );

// Cover photo under a dark gradient, or the brand color with soft light: the text is white on both (or ink on a
// light brand without a photo)
const buildMenuBackdrop = (card: MenuCardData): CardElement[] =>
  card.coverDataUrl
    ? [
        image(card.coverDataUrl, { ...FULL_SIZE, objectFit: 'cover' }),
        box({
          ...FULL_SIZE,
          backgroundImage:
            'linear-gradient(180deg, rgba(20, 16, 13, 0.30) 0%, rgba(20, 16, 13, 0.18) 30%, rgba(20, 16, 13, 0.62) 62%, rgba(20, 16, 13, 0.92) 100%)',
        }),
      ]
    : [
        box({ ...FULL_SIZE, background: card.brandColor }),
        box({
          ...FULL_SIZE,
          backgroundImage:
            'radial-gradient(circle at 88% 0%, rgba(255, 255, 255, 0.28) 0%, rgba(255, 255, 255, 0) 55%), radial-gradient(circle at 0% 100%, rgba(0, 0, 0, 0.16) 0%, rgba(0, 0, 0, 0) 60%)',
        }),
      ];

const buildMenuCard = (card: MenuCardData): CardElement => {
  const textColor = card.coverDataUrl ? CARD_WHITE : card.brandInk;
  const softTextColor = card.coverDataUrl ? 'rgba(255, 255, 255, 0.86)' : card.brandInk;
  // On the photo the button is the brand; on the brand color it is the paper
  const pill = card.coverDataUrl ? actionPill(MENU_CARD_ACTION, card.brandColor, card.brandInk, PHOTO_SHADOW)
    : actionPill(MENU_CARD_ACTION, CARD_PAPER, CARD_INK, PHOTO_SHADOW);
  return box({ position: 'relative', width: SHARE_IMAGE_WIDTH, height: SHARE_IMAGE_HEIGHT, background: CARD_INK, fontFamily: CARD_FONT_TEXT }, [
    ...buildMenuBackdrop(card),
    box({ position: 'absolute', top: 56, left: CARD_PADDING, alignItems: 'center', gap: 16 }, [
      box({ width: 44, height: 6, borderRadius: 3, background: card.coverDataUrl ? card.brandColor : card.brandInk }),
      element('div', { fontFamily: CARD_FONT_TEXT, fontWeight: 600, fontSize: 22, letterSpacing: 4, color: softTextColor }, MENU_CARD_EYEBROW),
    ]),
    box({ position: 'absolute', left: CARD_PADDING, right: CARD_PADDING, bottom: 60, alignItems: 'flex-end', justifyContent: 'space-between', gap: 40 }, [
      box({ alignItems: 'center', gap: 34, flexShrink: 1, minWidth: 0 }, [
        logoBadge(card, { size: LOGO_SIZE, radius: LOGO_RADIUS, color: CARD_WHITE, shadow: PHOTO_SHADOW }),
        box({ flexDirection: 'column', flexShrink: 1, minWidth: 0, maxWidth: 640 }, [
          clampedText(
            card.name,
            {
              fontFamily: CARD_FONT_DISPLAY,
              fontWeight: 600,
              fontSize: pickFontSize(card.name, NAME_SIZE_STEPS, LONG_NAME_FONT_SIZE),
              lineHeight: 1.04,
              letterSpacing: -1,
              color: textColor,
            },
            NAME_LINES,
          ),
          card.place
            ? element('div', { marginTop: 14, fontSize: 30, fontWeight: 500, color: softTextColor }, card.place)
            : null,
        ]),
      ]),
      box({ flexShrink: 0 }, [pill]),
    ]),
  ]);
};

// The dish photo, or the brand color with the restaurant logo (or the dish initial) when there is none
const buildDishVisual = (card: DishCardData): CardElement =>
  card.photoDataUrl
    ? box({ position: 'relative', width: DISH_PANEL_WIDTH, height: SHARE_IMAGE_HEIGHT, flexShrink: 0 }, [
        image(card.photoDataUrl, { width: DISH_PANEL_WIDTH, height: SHARE_IMAGE_HEIGHT, objectFit: 'cover' }),
        card.hasModel
          ? box(
              {
                position: 'absolute',
                top: 36,
                right: 36,
                alignItems: 'center',
                gap: 10,
                padding: '12px 20px',
                borderRadius: 999,
                background: CARD_WHITE,
                color: CARD_INK,
                fontSize: 24,
                fontWeight: 600,
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.22)',
              },
              [image(buildBoxIcon(CARD_INK), { width: 24, height: 24 }), DISH_CARD_3D_BADGE],
            )
          : null,
      ])
    : box(
        {
          width: DISH_PANEL_WIDTH,
          height: SHARE_IMAGE_HEIGHT,
          flexShrink: 0,
          alignItems: 'center',
          justifyContent: 'center',
          background: card.brandColor,
          backgroundImage: 'radial-gradient(circle at 80% 10%, rgba(255, 255, 255, 0.28) 0%, rgba(255, 255, 255, 0) 60%)',
        },
        [logoBadge({ ...card, initial: card.dishInitial }, { size: 236, radius: 56, color: CARD_PAPER, shadow: PHOTO_SHADOW })],
      );

const buildDishCard = (card: DishCardData): CardElement =>
  box({ width: SHARE_IMAGE_WIDTH, height: SHARE_IMAGE_HEIGHT, background: CARD_PAPER, fontFamily: CARD_FONT_TEXT }, [
    box({ flexDirection: 'column', justifyContent: 'space-between', width: DISH_TEXT_WIDTH, flexShrink: 0, padding: `${DISH_PANEL_PADDING_Y}px ${DISH_PANEL_PADDING_RIGHT}px ${DISH_PANEL_PADDING_Y}px ${CARD_PADDING}px` }, [
      box({ alignItems: 'center', gap: 18 }, [
        logoBadge(card, { size: 72, radius: 20, color: CARD_WHITE, shadow: PAPER_SHADOW }),
        box({ flexDirection: 'column', minWidth: 0 }, [
          clampedText(card.restaurantName, { fontSize: 26, fontWeight: 600, color: CARD_INK, lineHeight: 1.2 }, 1),
          card.place ? clampedText(card.place, { fontSize: 22, fontWeight: 500, color: CARD_INK_SOFT, lineHeight: 1.3 }, 1) : null,
        ]),
      ]),
      box({ flexDirection: 'column', gap: 18 }, [
        box({ width: 44, height: 6, borderRadius: 3, background: card.brandColor }),
        clampedText(
          card.dishName,
          {
            fontFamily: CARD_FONT_DISPLAY,
            fontWeight: 600,
            fontSize: pickFontSize(card.dishName, DISH_NAME_SIZE_STEPS, LONG_DISH_NAME_FONT_SIZE),
            lineHeight: 1.06,
            letterSpacing: -1,
            color: CARD_INK,
          },
          DISH_NAME_LINES,
        ),
        element('div', { fontFamily: CARD_FONT_DISPLAY, fontWeight: 600, fontSize: 48, color: card.brandText }, card.price),
      ]),
      box({}, [actionPill(DISH_CARD_ACTION, card.brandColor, card.brandInk, PAPER_SHADOW)]),
    ]),
    buildDishVisual(card),
  ]);

export const buildShareCardElement = (card: ShareCardData): CardElement =>
  card.kind === 'menu' ? buildMenuCard(card) : buildDishCard(card);
