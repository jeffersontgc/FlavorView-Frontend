import { actions } from 'astro:actions';
import { buildStudioFormAction, type StudioUrlState } from './studio-url';

// Every form of the studio posts to the current selection, so a rejected one re-renders in place
export const buildStudioFormActions = (state: StudioUrlState) => {
  const toFormAction = ({ queryString }: { queryString: string }) => buildStudioFormAction(state, queryString);
  return {
    category: {
      create: toFormAction(actions.categories.create),
      update: toFormAction(actions.categories.update),
      setVisibility: toFormAction(actions.categories.setVisibility),
      move: toFormAction(actions.categories.move),
      remove: toFormAction(actions.categories.remove),
    },
    dish: {
      create: toFormAction(actions.dishes.create),
      update: toFormAction(actions.dishes.update),
      move: toFormAction(actions.dishes.move),
      remove: toFormAction(actions.dishes.remove),
    },
    option: {
      create: toFormAction(actions.dishOptions.create),
      update: toFormAction(actions.dishOptions.update),
      move: toFormAction(actions.dishOptions.move),
      remove: toFormAction(actions.dishOptions.remove),
    },
    item: {
      create: toFormAction(actions.dishOptions.createItem),
      update: toFormAction(actions.dishOptions.updateItem),
      move: toFormAction(actions.dishOptions.moveItem),
      remove: toFormAction(actions.dishOptions.removeItem),
    },
  };
};

export type StudioFormActions = ReturnType<typeof buildStudioFormActions>;
