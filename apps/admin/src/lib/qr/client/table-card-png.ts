import { getMenuQrHandle } from '../init-menu-qrs';

// The full "Menú + Wi-Fi" card as a PNG, drawn from the card on screen so both always match. Sizes in px of the
// exported image: two 720px QRs print sharp at the card's 7 cm
const LAYOUT = {
  QR_SIZE: 720,
  PADDING_X: 72,
  PADDING_TOP: 64,
  PADDING_BOTTOM: 60,
  COLUMN_GAP: 80,
  NAME_FONT_SIZE: 46,
  NAME_GAP: 44,
  STEP_FONT_SIZE: 40,
  STEP_GAP: 34,
  DETAIL_FONT_SIZE: 32,
  DETAIL_GAP: 14,
  MIN_FONT_SIZE: 20,
  LINE_HEIGHT: 1.3,
  RADIUS: 54,
  BORDER_WIDTH: 3,
} as const;

// Fixed card colors (printed on white): the same as the card's classes
const COLORS = { BACKGROUND: '#ffffff', BORDER: '#e3e3e3', STEP: '#1f1a16', DETAIL: '#8a8f98' } as const;

const FONT_WEIGHTS = { NAME: 600, STEP: 700, DETAIL: 400 } as const;

const ELLIPSIS = '…';

type CardColumn = { qr: Blob; accent: string; accentColor: string; step: string; details: string[] };

type CardContent = { name: string; nameColor: string; fontFamily: string; columns: CardColumn[] };

const readText = (element: Element | null): string => element?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

const readColumn = async (column: HTMLElement): Promise<CardColumn> => {
  const qrNode = column.querySelector<HTMLElement>('[data-menu-qr]');
  const handle = qrNode ? await getMenuQrHandle(qrNode.id) : undefined;
  if (!handle) throw new Error('The QR is not ready');
  const accentNode = column.querySelector<HTMLElement>('[data-qr-accent]');
  const accent = readText(accentNode);
  return {
    qr: await handle.exportPng(LAYOUT.QR_SIZE),
    accent,
    accentColor: accentNode ? getComputedStyle(accentNode).color : COLORS.STEP,
    step: readText(column.querySelector('[data-qr-step]')).slice(accent.length),
    details: Array.from(column.querySelectorAll<HTMLElement>('[data-qr-detail]'))
      .filter((detail) => !detail.hidden)
      .map(readText),
  };
};

const readCard = async (card: HTMLElement): Promise<CardContent> => {
  const nameNode = card.querySelector<HTMLElement>('[data-qr-name]');
  const columns = Array.from(card.querySelectorAll<HTMLElement>('[data-qr-column]'));
  return {
    name: readText(nameNode),
    nameColor: nameNode ? getComputedStyle(nameNode).color : COLORS.STEP,
    fontFamily: getComputedStyle(nameNode ?? card).fontFamily,
    columns: await Promise.all(columns.map(readColumn)),
  };
};

const setFont = (context: CanvasRenderingContext2D, weight: number, size: number, family: string): void => {
  context.font = `${weight} ${size}px ${family}`;
};

// Shrinks the text until it fits the width; a text still too long ends with an ellipsis
const fitText = (context: CanvasRenderingContext2D, text: string, weight: number, size: number, family: string, maxWidth: number): string => {
  for (let fontSize = size; fontSize >= LAYOUT.MIN_FONT_SIZE; fontSize -= 2) {
    setFont(context, weight, fontSize, family);
    if (context.measureText(text).width <= maxWidth) return text;
  }
  let shortened = text;
  while (shortened.length > 1 && context.measureText(`${shortened}${ELLIPSIS}`).width > maxWidth) shortened = shortened.slice(0, -1);
  return `${shortened}${ELLIPSIS}`;
};

const lineHeightOf = (fontSize: number): number => fontSize * LAYOUT.LINE_HEIGHT;

const measureCardHeight = (columns: CardColumn[]): number => {
  const mostDetails = Math.max(...columns.map(({ details }) => details.length));
  return (
    LAYOUT.PADDING_TOP +
    lineHeightOf(LAYOUT.NAME_FONT_SIZE) +
    LAYOUT.NAME_GAP +
    LAYOUT.QR_SIZE +
    LAYOUT.STEP_GAP +
    lineHeightOf(LAYOUT.STEP_FONT_SIZE) +
    mostDetails * (LAYOUT.DETAIL_GAP + lineHeightOf(LAYOUT.DETAIL_FONT_SIZE)) +
    LAYOUT.PADDING_BOTTOM
  );
};

const drawCardSurface = (context: CanvasRenderingContext2D, width: number, height: number): void => {
  const inset = LAYOUT.BORDER_WIDTH / 2;
  context.beginPath();
  context.roundRect(inset, inset, width - LAYOUT.BORDER_WIDTH, height - LAYOUT.BORDER_WIDTH, LAYOUT.RADIUS);
  context.fillStyle = COLORS.BACKGROUND;
  context.fill();
  context.lineWidth = LAYOUT.BORDER_WIDTH;
  context.strokeStyle = COLORS.BORDER;
  context.stroke();
};

// "1 · Conéctate al Wi-Fi": the number in the brand color, the rest in ink, centered as one line
const drawStep = (context: CanvasRenderingContext2D, column: CardColumn, family: string, centerX: number, top: number): void => {
  const step = fitText(context, column.step, FONT_WEIGHTS.STEP, LAYOUT.STEP_FONT_SIZE, family, LAYOUT.QR_SIZE);
  const accentWidth = context.measureText(column.accent).width;
  const startX = centerX - (accentWidth + context.measureText(step).width) / 2;
  context.textAlign = 'left';
  context.fillStyle = column.accentColor;
  context.fillText(column.accent, startX, top);
  context.fillStyle = COLORS.STEP;
  context.fillText(step, startX + accentWidth, top);
  context.textAlign = 'center';
};

const drawColumn = async (context: CanvasRenderingContext2D, column: CardColumn, family: string, left: number, top: number): Promise<void> => {
  const centerX = left + LAYOUT.QR_SIZE / 2;
  context.drawImage(await createImageBitmap(column.qr), left, top, LAYOUT.QR_SIZE, LAYOUT.QR_SIZE);
  let lineTop = top + LAYOUT.QR_SIZE + LAYOUT.STEP_GAP;
  drawStep(context, column, family, centerX, lineTop);
  lineTop += lineHeightOf(LAYOUT.STEP_FONT_SIZE);
  for (const detail of column.details) {
    lineTop += LAYOUT.DETAIL_GAP;
    context.fillStyle = COLORS.DETAIL;
    context.fillText(fitText(context, detail, FONT_WEIGHTS.DETAIL, LAYOUT.DETAIL_FONT_SIZE, family, LAYOUT.QR_SIZE), centerX, lineTop);
    lineTop += lineHeightOf(LAYOUT.DETAIL_FONT_SIZE);
  }
};

const drawCard = async (content: CardContent): Promise<HTMLCanvasElement> => {
  const { columns, fontFamily } = content;
  const width = LAYOUT.PADDING_X * 2 + columns.length * LAYOUT.QR_SIZE + (columns.length - 1) * LAYOUT.COLUMN_GAP;
  const height = measureCardHeight(columns);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.ceil(height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');

  drawCardSurface(context, width, canvas.height);
  context.textAlign = 'center';
  context.textBaseline = 'top';
  context.fillStyle = content.nameColor;
  const nameMaxWidth = width - LAYOUT.PADDING_X * 2;
  context.fillText(fitText(context, content.name, FONT_WEIGHTS.NAME, LAYOUT.NAME_FONT_SIZE, fontFamily, nameMaxWidth), width / 2, LAYOUT.PADDING_TOP);

  const columnsTop = LAYOUT.PADDING_TOP + lineHeightOf(LAYOUT.NAME_FONT_SIZE) + LAYOUT.NAME_GAP;
  for (const [index, column] of columns.entries()) {
    await drawColumn(context, column, fontFamily, LAYOUT.PADDING_X + index * (LAYOUT.QR_SIZE + LAYOUT.COLUMN_GAP), columnsTop);
  }
  return canvas;
};

const toPngBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The card could not be exported'))), 'image/png'),
  );

const saveBlob = (blob: Blob, fileName: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${fileName}.png`;
  link.click();
  // Released after the click handed the file to the browser
  window.setTimeout(() => URL.revokeObjectURL(url));
};

// Downloads the card exactly as shown (the password line only when it is visible)
export const downloadTableCardPng = async (card: HTMLElement, fileName: string): Promise<void> => {
  await document.fonts.ready;
  const canvas = await drawCard(await readCard(card));
  saveBlob(await toPngBlob(canvas), fileName);
};
