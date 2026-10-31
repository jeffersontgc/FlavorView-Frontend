// Same pattern as the API (brandColor): #RRGGBB. Kept apart from the schemas so browser scripts can use it without bundling zod.
export const BRAND_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

export const isBrandColor = (value: string): boolean => BRAND_COLOR_PATTERN.test(value);
