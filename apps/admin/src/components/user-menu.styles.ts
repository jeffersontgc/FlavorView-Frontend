// Where the account panel opens: beside the rail avatar (desktop) or below the top bar avatar (mobile)
export const PANEL_PLACEMENT_CLASSES = {
  rail: 'bottom-0 left-full ml-3',
  bar: 'right-0 top-full mt-2',
} as const;

export type UserMenuPlacement = keyof typeof PANEL_PLACEMENT_CLASSES;
