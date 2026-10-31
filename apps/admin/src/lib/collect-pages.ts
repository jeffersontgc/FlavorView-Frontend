// Largest page the API serves (web-be PAGINATION.MAX_TAKE): menus are small, so a handful of pages at most
export const API_MAX_PAGE_SIZE = 100;
const FIRST_PAGE = 1;

type Page<TItem> = { items: TItem[]; pageInfo: { lastPage: number } };

// Every item of a paginated listing: the first page says how many more there are, those are read in parallel
export const collectAllPages = async <TItem>(fetchPage: (page: number) => Promise<Page<TItem>>): Promise<TItem[]> => {
  const first = await fetchPage(FIRST_PAGE);
  const remainingPages = Array.from({ length: Math.max(0, first.pageInfo.lastPage - FIRST_PAGE) }, (_, index) => index + 2);
  const rest = await Promise.all(remainingPages.map(fetchPage));
  return [first, ...rest].flatMap((page) => page.items);
};

export const buildPagination = (page: number) => ({ page, take: API_MAX_PAGE_SIZE });
