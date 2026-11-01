// "Menú + Wi-Fi" card: the menu card (option 3) widened to two QRs. Printed on white paper, so its colors are fixed
// like the menu card's: border #e3e3e3, radius 18px, padding 22/22/18, caption gray #8a8f98
export const WIFI_CARD_CLASSES =
  'flex w-fit max-w-full flex-col items-center gap-4 rounded-[18px] border border-[#e3e3e3] bg-white px-[22px] pt-[22px] pb-[18px] shadow-sm';

// Side by side; they stack when the card does not fit both (narrow screens)
export const WIFI_CARD_COLUMNS_CLASSES = 'flex flex-wrap items-start justify-center gap-x-6 gap-y-5';

export const WIFI_CARD_COLUMN_CLASSES = 'flex w-min max-w-full flex-col items-center gap-2 text-center';

export const WIFI_CARD_STEP_CLASSES = 'm-0 mt-1 font-sans text-[13px] font-bold whitespace-nowrap text-[#1f1a16]';

export const WIFI_CARD_ACCENT_CLASSES = 'text-primary';

export const WIFI_CARD_DETAIL_CLASSES = 'm-0 -mt-1 font-sans text-xs tracking-[0.02em] wrap-break-word text-[#8a8f98]';

export const WIFI_CARD_DETAIL_VALUE_CLASSES = 'font-semibold text-[#5c5249]';

// The QR's wrapper never grows past its column: on paper the QR is drawn large and scaled down to the column
export const WIFI_CARD_QR_CLASSES = 'w-full max-w-full';
