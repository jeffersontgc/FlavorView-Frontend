import { validate as isUuid } from 'uuid';

export const STUDIO_PATH = '/menu';

// The URL holds the whole selection, so a link can be shared and the back button walks through it
export const STUDIO_PARAMS = {
  CATEGORY: 'categoria',
  DISH: 'plato',
  NEW_DISH: 'nuevo',
  OPTION: 'opcion',
} as const;

const NEW_DISH_FLAG = '1';

export type StudioUrlState = {
  categoryUuid?: string;
  dishUuid?: string;
  // The option group shown expanded in the inspector (one at a time)
  optionUuid?: string;
  isNewDish?: boolean;
};

// What an action changes in the selection: `null` removes a value, `undefined` keeps it
export type StudioStatePatch = { [Key in keyof StudioUrlState]?: StudioUrlState[Key] | null };

const readUuidParam = (params: URLSearchParams, name: string): string | undefined => {
  const value = params.get(name);
  return value && isUuid(value) ? value : undefined;
};

// Anything that is not a uuid is ignored, so a tampered URL falls back to the default selection
export const readStudioUrlState = ({ searchParams }: URL): StudioUrlState => ({
  categoryUuid: readUuidParam(searchParams, STUDIO_PARAMS.CATEGORY),
  dishUuid: readUuidParam(searchParams, STUDIO_PARAMS.DISH),
  optionUuid: readUuidParam(searchParams, STUDIO_PARAMS.OPTION),
  isNewDish: searchParams.get(STUDIO_PARAMS.NEW_DISH) === NEW_DISH_FLAG,
});

const toSearchParams = ({ categoryUuid, dishUuid, optionUuid, isNewDish }: StudioUrlState): URLSearchParams => {
  const params = new URLSearchParams();
  if (categoryUuid) params.set(STUDIO_PARAMS.CATEGORY, categoryUuid);
  if (dishUuid) params.set(STUDIO_PARAMS.DISH, dishUuid);
  else if (isNewDish) params.set(STUDIO_PARAMS.NEW_DISH, NEW_DISH_FLAG);
  if (dishUuid && optionUuid) params.set(STUDIO_PARAMS.OPTION, optionUuid);
  return params;
};

export const buildStudioPath = (state: StudioUrlState): string => {
  const query = toSearchParams(state).toString();
  return query ? `${STUDIO_PATH}?${query}` : STUDIO_PATH;
};

const patchValue = <TValue>(patched: TValue | null | undefined, current: TValue | undefined): TValue | undefined =>
  patched === null ? undefined : (patched ?? current);

export const applyStudioPatch = (state: StudioUrlState, patch: StudioStatePatch): StudioUrlState => ({
  categoryUuid: patchValue(patch.categoryUuid, state.categoryUuid),
  dishUuid: patchValue(patch.dishUuid, state.dishUuid),
  optionUuid: patchValue(patch.optionUuid, state.optionUuid),
  isNewDish: patchValue(patch.isNewDish, state.isNewDish),
});

// Forms post to the current selection plus the action, so a rejected form re-renders exactly where it was
export const buildStudioFormAction = (state: StudioUrlState, actionQueryString: string): string => {
  const params = toSearchParams(state);
  new URLSearchParams(actionQueryString).forEach((value, name) => params.set(name, value));
  return `${STUDIO_PATH}?${params.toString()}`;
};
