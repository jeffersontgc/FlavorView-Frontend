// The print page shows one big card, centered. Everything but the card is hidden when printing (`print:hidden`).
// The paper size lives in the page's `@page` rule (Letter, the paper most printers use in Nicaragua)
export const PRINT_PAGE_CLASSES =
  'mx-auto flex min-h-dvh max-w-3xl flex-col items-center gap-5 px-5 py-8 [print-color-adjust:exact] print:min-h-screen print:max-w-none print:justify-center print:p-0';

export const PRINT_TOOLBAR_CLASSES = 'flex w-full items-center justify-between gap-3 print:hidden';

export const PRINT_HINT_CLASSES = 'text-center text-[13px] text-muted print:hidden';

// The screen card (option 3) scaled up ~2x: QR of 10 cm (more than the 9 cm minimum to scan from a table), with the
// padding, radius and text in the same proportions. The QR is drawn at PRINT_QR_DRAW_SIZE and scaled down by CSS
export const PRINT_CARD_CLASSES =
  'w-[calc(10cm+84px)]! gap-5! rounded-[35px]! px-[42px]! pt-[42px]! pb-[35px]! shadow-none! [&_[data-qr-name]]:text-[27px] [&_[data-qr-caption]]:text-[23px] [&_[data-qr-caption]]:-mt-3';

export const PRINT_QR_DRAW_SIZE = 960;

// "Menú + Wi-Fi" on paper: the same scale as the menu card, with two QRs of 7 cm (well above the 4 cm minimum, and
// both fit side by side on Letter). On a narrow screen the columns stack; on paper they never do
export const PRINT_WIFI_CARD_CLASSES =
  'w-[calc(15.2cm+84px)]! gap-6! rounded-[35px]! px-[42px]! pt-[42px]! pb-[35px]! shadow-none! print:max-w-none! [&_[data-qr-columns]]:gap-x-[1.2cm]! [&_[data-qr-columns]]:gap-y-8! print:[&_[data-qr-columns]]:flex-nowrap! [&_[data-qr-column]]:w-[7cm]! [&_[data-qr-column]]:gap-3! [&_[data-qr-name]]:text-[27px] [&_[data-qr-step]]:text-[25px] [&_[data-qr-detail]]:text-[21px]';
