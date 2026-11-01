import {
  formatMenuMoney,
  getMenuPlace,
  getVisibleSections,
  hasViewerModel,
  type MenuDish,
  type PublicMenu,
} from '../menu-view';
import {
  DISH_DESCRIPTION_FILLERS,
  DISH_VIEW_IN_3D_SENTENCE,
  ELLIPSIS,
  INDEXABLE_ROBOTS,
  LIST_CONJUNCTION,
  LIST_SEPARATOR,
  LOWEST_PRICE_PREFIX,
  MAX_DESCRIPTION_CATEGORIES,
  MAX_DESCRIPTION_DISHES,
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
  MENU_DESCRIPTION_FILLERS,
  MENU_TITLE_PREFIX,
  MENU_TITLE_SUFFIX,
  MIN_DESCRIPTION_LENGTH,
  MORE_DISHES_SUFFIX,
  NOINDEX_ROBOTS,
  PLACE_PREFIX,
  PREVIEW_ROBOTS,
  PRICE_RANGE_SEPARATOR,
  TITLE_SEPARATOR,
  VIEW_IN_3D_SENTENCE,
} from './seo-constants';

// Titles, descriptions and robots rules of the menu pages, built only from the menu's own data. Every builder is
// deterministic (same menu, same text) and returns plain text: Astro escapes it into the attributes.

type MenuForText = Pick<PublicMenu, 'name' | 'city' | 'country' | 'currency' | 'categories'>;
export type PriceRange = { min: number; max: number };

const WHITESPACE_RUN = /\s+/g;
const SENTENCE_END = /[.!?…]$/;
const TRAILING_PUNCTUATION = /[\s,;:·–—-]+$/;
// A word boundary this far into the limit or later is a better cut than the middle of a word
const MIN_WORD_CUT_SHARE = 0.6;
const SPACE = ' ';

const getLength = (text: string): number => Array.from(text).length;

export const normalizeWhitespace = (text: string): string => text.replace(WHITESPACE_RUN, SPACE).trim();

// Cuts to at most `maxLength` characters (code points), at a word boundary when one is close, ending with "…"
export const truncateText = (text: string, maxLength: number): string => {
  const characters = Array.from(text);
  if (characters.length <= maxLength) return text;
  const cut = characters.slice(0, maxLength - 1).join('');
  const lastSpace = cut.lastIndexOf(SPACE);
  const atWord = lastSpace >= cut.length * MIN_WORD_CUT_SHARE ? cut.slice(0, lastSpace) : cut;
  return `${atWord.replace(TRAILING_PUNCTUATION, '')}${ELLIPSIS}`;
};

// "A", "A y B", "A, B y C"
export const joinNaturalList = (items: readonly string[]): string => {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(LIST_SEPARATOR)}${LIST_CONJUNCTION}${items.at(-1)}`;
};

const ensureSentenceEnd = (text: string): string => (SENTENCE_END.test(text) ? text : `${text}.`);

const joinSentences = (sentences: readonly string[]): string => sentences.filter(Boolean).join(SPACE);

// Adds the fillers in order while the text is shorter than the minimum and the next one still fits
const padDescription = (text: string, fillers: readonly string[]): string =>
  fillers.reduce((padded, filler) => {
    const candidate = joinSentences([padded, filler]);
    return getLength(padded) < MIN_DESCRIPTION_LENGTH && getLength(candidate) <= MAX_DESCRIPTION_LENGTH ? candidate : padded;
  }, text);

// "Menú de La Casona en Granada · Precios y fotos": without the suffix, then without the place, then with the name cut,
// until it fits
export const buildMenuTitle = (menu: Pick<PublicMenu, 'name' | 'city' | 'country'>): string => {
  const name = normalizeWhitespace(menu.name);
  const place = normalizeWhitespace(getMenuPlace(menu));
  const withName = `${MENU_TITLE_PREFIX}${name}`;
  const withPlace = place ? `${withName}${PLACE_PREFIX}${place}` : withName;
  const candidates = [`${withPlace}${MENU_TITLE_SUFFIX}`, withPlace, withName];
  return candidates.find((candidate) => getLength(candidate) <= MAX_TITLE_LENGTH) ?? truncateText(withName, MAX_TITLE_LENGTH);
};

// "Churrasco · La Casona": the dish name is cut first, the restaurant keeps its whole name while it fits
export const buildDishTitle = (dishName: string, menuName: string): string => {
  const dish = normalizeWhitespace(dishName);
  const restaurant = normalizeWhitespace(menuName);
  const title = `${dish}${TITLE_SEPARATOR}${restaurant}`;
  if (getLength(title) <= MAX_TITLE_LENGTH) return title;
  const roomForDish = MAX_TITLE_LENGTH - getLength(`${TITLE_SEPARATOR}${restaurant}`);
  if (roomForDish >= getLength(TITLE_SEPARATOR) + getLength(ELLIPSIS) * 2) {
    return `${truncateText(dish, roomForDish)}${TITLE_SEPARATOR}${restaurant}`;
  }
  return truncateText(title, MAX_TITLE_LENGTH);
};

const getVisibleDishes = (menu: Pick<PublicMenu, 'categories'>): MenuDish[] =>
  getVisibleSections(menu).flatMap((section) => section.dishes);

// Lowest and highest price of the dishes the diner sees, in the main currency (null without dishes)
export const getMenuPriceRange = (menu: Pick<PublicMenu, 'categories'>): PriceRange | null => {
  const prices = getVisibleDishes(menu).map((dish) => dish.price);
  if (prices.length === 0) return null;
  return { min: Math.min(...prices), max: Math.max(...prices) };
};

// "C$ 110 – C$ 480" (or one price when they are all the same)
export const formatPriceRange = (menu: Pick<PublicMenu, 'categories' | 'currency'>): string | null => {
  const range = getMenuPriceRange(menu);
  if (!range) return null;
  const min = formatMenuMoney(range.min, menu.currency);
  return range.min === range.max ? min : `${min}${PRICE_RANGE_SEPARATOR}${formatMenuMoney(range.max, menu.currency)}`;
};

// One dish per category first (available ones before sold-out ones), so the description shows the menu's variety
const getFeaturedDishNames = (menu: Pick<PublicMenu, 'categories'>): string[] => {
  const sections = getVisibleSections(menu);
  const rankDishes = (dishes: MenuDish[]): MenuDish[] => [
    ...dishes.filter((dish) => dish.isAvailable),
    ...dishes.filter((dish) => !dish.isAvailable),
  ];
  const ranked = sections.map((section) => rankDishes(section.dishes));
  const firstOfEach = ranked.map((dishes) => dishes[0]).filter((dish): dish is MenuDish => dish !== undefined);
  const rest = ranked.flatMap((dishes) => dishes.slice(1));
  return [...new Set([...firstOfEach, ...rest].map((dish) => normalizeWhitespace(dish.name)))];
};

const buildDishSentence = (dishNames: string[], shownCount: number, lowestPrice: string | null): string => {
  const pricePart = lowestPrice ? `${LOWEST_PRICE_PREFIX}${lowestPrice}` : '';
  if (shownCount === 0) return lowestPrice ? `Platos${pricePart}.` : '';
  const shown = dishNames.slice(0, shownCount);
  const list = dishNames.length > shownCount ? `${shown.join(LIST_SEPARATOR)}${MORE_DISHES_SUFFIX}` : joinNaturalList(shown);
  return `${list}${pricePart}.`;
};

// Richest first: the first one that fits the description limit wins
const DESCRIPTION_DETAIL_LEVELS: readonly { categories: number; dishes: number }[] = [
  { categories: 3, dishes: 3 },
  { categories: 3, dishes: 2 },
  { categories: 2, dishes: 2 },
  { categories: 2, dishes: 1 },
  { categories: 1, dishes: 1 },
  { categories: 0, dishes: 1 },
  { categories: 0, dishes: 0 },
];

// "Menú de La Casona en Granada: Entradas, Platos fuertes y Postres. Vigorón, Churrasco y más desde C$ 120. Míralo en
// 3D." — 140 to 160 characters when the data allows it, never more than 160
export const buildMenuDescription = (menu: MenuForText): string => {
  const name = normalizeWhitespace(menu.name);
  const place = normalizeWhitespace(getMenuPlace(menu));
  const intro = `${MENU_TITLE_PREFIX}${name}${place ? `${PLACE_PREFIX}${place}` : ''}`;
  const categoryNames = getVisibleSections(menu).map((section) => normalizeWhitespace(section.name));
  const dishNames = getFeaturedDishNames(menu);
  const range = getMenuPriceRange(menu);
  const lowestPrice = range ? formatMenuMoney(range.min, menu.currency) : null;
  const has3d = getVisibleDishes(menu).some(hasViewerModel);

  const candidates = DESCRIPTION_DETAIL_LEVELS.map(({ categories, dishes }) => {
    const shownCategories = categoryNames.slice(0, Math.min(categories, MAX_DESCRIPTION_CATEGORIES));
    const opening = shownCategories.length > 0 ? `${intro}: ${joinNaturalList(shownCategories)}.` : `${intro}.`;
    const shownDishes = Math.min(dishes, MAX_DESCRIPTION_DISHES, dishNames.length);
    return joinSentences([opening, buildDishSentence(dishNames, shownDishes, lowestPrice), has3d ? VIEW_IN_3D_SENTENCE : '']);
  });
  const fitting = candidates.find((candidate) => getLength(candidate) <= MAX_DESCRIPTION_LENGTH);
  return fitting ? padDescription(fitting, MENU_DESCRIPTION_FILLERS) : truncateText(candidates.at(-1) ?? intro, MAX_DESCRIPTION_LENGTH);
};

// "Corte de res a la parrilla… C$ 480 en La Casona, Granada. Míralo en 3D sobre tu mesa." The dish's own text is cut
// first; the price and the restaurant always stay
export const buildDishDescription = (
  menu: Pick<PublicMenu, 'name' | 'city' | 'country' | 'currency'>,
  dish: Pick<MenuDish, 'name' | 'description' | 'price' | 'modelGlbUrl'>,
): string => {
  const place = normalizeWhitespace(getMenuPlace(menu));
  const restaurant = `${normalizeWhitespace(menu.name)}${place ? `, ${place}` : ''}`;
  const price = formatMenuMoney(dish.price, menu.currency);
  const ownText = normalizeWhitespace(dish.description ?? '');
  const lead = ownText ? ensureSentenceEnd(ownText) : `${normalizeWhitespace(dish.name)}.`;
  const tail = joinSentences([`${price} en ${restaurant}.`, hasViewerModel(dish) ? DISH_VIEW_IN_3D_SENTENCE : '']);
  const roomForLead = MAX_DESCRIPTION_LENGTH - getLength(tail) - getLength(SPACE);
  const description = roomForLead > 0 ? joinSentences([truncateText(lead, roomForLead), tail]) : truncateText(tail, MAX_DESCRIPTION_LENGTH);
  return padDescription(description, DISH_DESCRIPTION_FILLERS);
};

// Vercel preview and development deployments must never be indexed; production and any non-Vercel host may be
export const isIndexableDeployment = (vercelEnv: string | undefined): boolean =>
  vercelEnv === undefined || vercelEnv === 'production';

// The robots meta of a page: only a served menu on an indexable deployment is indexed
export const getRobotsDirective = ({ hasMenu, isIndexable }: { hasMenu: boolean; isIndexable: boolean }): string => {
  if (!isIndexable) return PREVIEW_ROBOTS;
  return hasMenu ? INDEXABLE_ROBOTS : NOINDEX_ROBOTS;
};
