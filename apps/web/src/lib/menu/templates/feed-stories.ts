import { getInitials, type MenuSection } from '../menu-view';

export type FeedStory = { sectionSlug: string; label: string; photoUrl: string | null; initial: string };

// Feed's "stories", one per category: the photo of its first dish that has one (a dish photo, so the circle crop is
// fine). Without any photo in the category, the story shows the category initial on the brand color
export const buildFeedStories = (sections: MenuSection[]): FeedStory[] =>
  sections.map((section) => ({
    sectionSlug: section.slug,
    label: section.name,
    photoUrl: section.dishes.find((dish) => Boolean(dish.imageUrl))?.imageUrl ?? null,
    initial: getInitials(section.name),
  }));
