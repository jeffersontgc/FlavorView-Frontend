import { prefersReducedMotion } from './motion';

// Lateral's sticky side rail: the category in view is highlighted as the page scrolls (IntersectionObserver), and
// tapping one scrolls to its section. Without JavaScript the rail items are plain #anchors.
const RAIL_SELECTOR = '[data-lateral-rail]';
const RAIL_ITEM_SELECTOR = 'a[data-rail-target]';
const SECTION_SELECTOR = 'section[data-menu-section]';
const MENU_END_SELECTOR = '[data-menu-end]';
const SECTION_HEADING_SELECTOR = 'h2';
const ACTIVE_ITEM_ATTRIBUTE = 'aria-current';
// "location": the current place within the page
const ACTIVE_ITEM_VALUE = 'location';
// A thin line near the top of the viewport (the rail has no top bar above it): the section crossing it is the current one
const SPY_LINE_ROOT_MARGIN = '-20% 0px -79% 0px';
// If `scrollend` never fires (no scroll was needed), the spy resumes after this long
const JUMP_RELEASE_FALLBACK_MS = 1200;

const getScrollBehavior = (): ScrollBehavior => (prefersReducedMotion() ? 'auto' : 'smooth');

// A rail taller than the viewport scrolls on its own: keep the current item inside it
const revealItem = (rail: HTMLElement, item: HTMLElement): void => {
  const isOutOfView = item.offsetTop < rail.scrollTop || item.offsetTop + item.offsetHeight > rail.scrollTop + rail.clientHeight;
  if (isOutOfView) rail.scrollTo({ top: item.offsetTop - rail.clientHeight / 4, behavior: getScrollBehavior() });
};

export const startLateralRail = (): void => {
  const rail = document.querySelector<HTMLElement>(RAIL_SELECTOR);
  if (!rail) return;
  const items = Array.from(rail.querySelectorAll<HTMLAnchorElement>(RAIL_ITEM_SELECTOR));
  const sections = Array.from(document.querySelectorAll<HTMLElement>(SECTION_SELECTOR));
  const [firstSection] = sections;
  const lastSection = sections.at(-1);
  if (!firstSection || !lastSection) return;

  const listeners = new AbortController();
  const sectionsOnLine = new Set<string>();
  let isMenuEndVisible = false;
  let isJumping = false;
  let jumpReleaseTimer: number | undefined;
  let activeId = firstSection.id;

  const activate = (sectionId: string): void => {
    if (sectionId === activeId) return;
    activeId = sectionId;
    items.forEach((item) => {
      if (item.dataset.railTarget === sectionId) {
        item.setAttribute(ACTIVE_ITEM_ATTRIBUTE, ACTIVE_ITEM_VALUE);
        revealItem(rail, item);
      } else {
        item.removeAttribute(ACTIVE_ITEM_ATTRIBUTE);
      }
    });
  };

  const syncWithScroll = (): void => {
    if (isJumping) return;
    // A short last section never reaches the line: at the end of the menu it is the current one
    if (isMenuEndVisible && window.scrollY > 0) return activate(lastSection.id);
    const current = sections.find((section) => sectionsOnLine.has(section.id));
    if (current) return activate(current.id);
    // Back above the first section (the cover is on screen)
    if (firstSection.getBoundingClientRect().top > 0) activate(firstSection.id);
  };

  const lineObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const { id } = entry.target as HTMLElement;
        if (entry.isIntersecting) sectionsOnLine.add(id);
        else sectionsOnLine.delete(id);
      });
      syncWithScroll();
    },
    { rootMargin: SPY_LINE_ROOT_MARGIN },
  );
  sections.forEach((section) => lineObserver.observe(section));

  const endObserver = new IntersectionObserver(([entry]) => {
    isMenuEndVisible = Boolean(entry?.isIntersecting);
    syncWithScroll();
  });
  const menuEnd = document.querySelector<HTMLElement>(MENU_END_SELECTOR);
  if (menuEnd) endObserver.observe(menuEnd);

  const releaseJump = (): void => {
    if (!isJumping) return;
    isJumping = false;
    window.clearTimeout(jumpReleaseTimer);
  };

  const handleItemClick = (event: MouseEvent, item: HTMLAnchorElement): void => {
    const section = sections.find((candidate) => candidate.id === item.dataset.railTarget);
    if (!section) return;
    event.preventDefault();
    isJumping = true;
    window.clearTimeout(jumpReleaseTimer);
    activate(section.id);
    window.addEventListener('scrollend', releaseJump, { once: true, signal: listeners.signal });
    jumpReleaseTimer = window.setTimeout(releaseJump, JUMP_RELEASE_FALLBACK_MS);
    section.scrollIntoView({ behavior: getScrollBehavior(), block: 'start' });
    section.querySelector<HTMLElement>(SECTION_HEADING_SELECTOR)?.focus({ preventScroll: true });
    history.replaceState(history.state, '', `#${section.id}`);
  };

  items.forEach((item) => item.addEventListener('click', (event) => handleItemClick(event, item), { signal: listeners.signal }));

  // Cleanup when the page goes away for good (a page kept in the back/forward cache keeps its observers)
  const stop = (event: PageTransitionEvent): void => {
    if (event.persisted) return;
    lineObserver.disconnect();
    endObserver.disconnect();
    window.clearTimeout(jumpReleaseTimer);
    listeners.abort();
  };
  window.addEventListener('pagehide', stop, { signal: listeners.signal });
};
