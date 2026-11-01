import { prefersReducedMotion } from './motion';

// Sticky category tabs: the active tab follows the scroll (IntersectionObserver), and tapping a tab scrolls to its
// section, smoothly or instantly with reduced motion. Without JavaScript the tabs are plain #anchors.
const TABS_SELECTOR = '[data-category-tabs]';
const TAB_SELECTOR = 'a[data-tab-target]';
const SECTION_SELECTOR = 'section[data-menu-section]';
const MENU_END_SELECTOR = '[data-menu-end]';
const SECTION_HEADING_SELECTOR = 'h2';
const ACTIVE_TAB_ATTRIBUTE = 'aria-current';
// The tab of the section in view: "location" is the token for the current place within the page
const ACTIVE_TAB_VALUE = 'location';
// If `scrollend` never fires (no scroll was needed), the scrollspy resumes after this long
const JUMP_RELEASE_FALLBACK_MS = 1200;
// The line just below the sticky tabs that decides which section is "current"
const SPY_LINE_HEIGHT_PX = 1;

const getScrollBehavior = (): ScrollBehavior =>
  prefersReducedMotion() ? 'auto' : 'smooth';

const revealTab = (tabList: HTMLElement, tab: HTMLElement): void => {
  const isOutOfView =
    tab.offsetLeft < tabList.scrollLeft || tab.offsetLeft + tab.offsetWidth > tabList.scrollLeft + tabList.clientWidth;
  if (isOutOfView) tabList.scrollTo({ left: tab.offsetLeft - tabList.clientWidth / 4, behavior: getScrollBehavior() });
};

const buildSpyRootMargin = (tabs: HTMLElement): string => {
  const tabsBottom = Math.round(tabs.getBoundingClientRect().height);
  const belowLine = Math.max(0, window.innerHeight - tabsBottom - SPY_LINE_HEIGHT_PX);
  return `-${tabsBottom}px 0px -${belowLine}px 0px`;
};

export const startCategoryTabs = (): void => {
  const tabs = document.querySelector<HTMLElement>(TABS_SELECTOR);
  if (!tabs) return;
  const tabLinks = Array.from(tabs.querySelectorAll<HTMLAnchorElement>(TAB_SELECTOR));
  const sections = Array.from(document.querySelectorAll<HTMLElement>(SECTION_SELECTOR));
  const [firstSection] = sections;
  const lastSection = sections.at(-1);
  if (!firstSection || !lastSection) return;

  const sectionsOnLine = new Set<string>();
  let isMenuEndVisible = false;
  let isJumping = false;
  // After a jump the tapped tab stays current until the diner scrolls again: near the end of the menu the page cannot
  // scroll far enough, and the end-of-menu rule would otherwise light up the last tab instead of the tapped one
  let isHoldingJumpTarget = false;
  let jumpReleaseTimer: number | undefined;
  let activeId = firstSection.id;

  const activate = (sectionId: string): void => {
    if (sectionId === activeId) return;
    activeId = sectionId;
    tabLinks.forEach((tab) => {
      const isActive = tab.dataset.tabTarget === sectionId;
      if (isActive) {
        tab.setAttribute(ACTIVE_TAB_ATTRIBUTE, ACTIVE_TAB_VALUE);
        revealTab(tabs, tab);
      } else {
        tab.removeAttribute(ACTIVE_TAB_ATTRIBUTE);
      }
    });
  };

  const syncWithScroll = (): void => {
    if (isJumping || isHoldingJumpTarget) return;
    // Only once the diner has scrolled: a short menu shows its end on load, and the first tab must stay current there
    if (isMenuEndVisible && window.scrollY > 0) return activate(lastSection.id);
    const current = sections.find((section) => sectionsOnLine.has(section.id));
    if (current) return activate(current.id);
    // Back above the first section (the cover is on screen): the first tab is the current one again
    if (firstSection.getBoundingClientRect().top >= tabs.getBoundingClientRect().bottom) activate(firstSection.id);
  };

  const handleLineCrossing = (entries: IntersectionObserverEntry[]): void => {
    entries.forEach((entry) => {
      const { id } = entry.target as HTMLElement;
      if (entry.isIntersecting) sectionsOnLine.add(id);
      else sectionsOnLine.delete(id);
    });
    syncWithScroll();
  };

  let lineObserver: IntersectionObserver | null = null;
  const observeLine = (): void => {
    lineObserver?.disconnect();
    sectionsOnLine.clear();
    lineObserver = new IntersectionObserver(handleLineCrossing, { rootMargin: buildSpyRootMargin(tabs) });
    sections.forEach((section) => lineObserver?.observe(section));
  };

  // A short last section never reaches the line: at the end of the menu it becomes the current one
  const menuEnd = document.querySelector<HTMLElement>(MENU_END_SELECTOR);
  if (menuEnd) {
    new IntersectionObserver(([entry]) => {
      isMenuEndVisible = Boolean(entry?.isIntersecting);
      syncWithScroll();
    }).observe(menuEnd);
  }

  const releaseHold = (): void => {
    isHoldingJumpTarget = false;
    syncWithScroll();
  };

  const releaseJump = (): void => {
    if (!isJumping) return;
    isJumping = false;
    isHoldingJumpTarget = true;
    window.addEventListener('scroll', releaseHold, { once: true, passive: true });
  };

  const handleTabClick = (event: MouseEvent, tab: HTMLAnchorElement): void => {
    const section = sections.find((candidate) => candidate.id === tab.dataset.tabTarget);
    if (!section) return;
    event.preventDefault();
    isJumping = true;
    isHoldingJumpTarget = false;
    window.removeEventListener('scroll', releaseHold);
    window.removeEventListener('scrollend', releaseJump);
    window.clearTimeout(jumpReleaseTimer);
    activate(section.id);
    window.addEventListener('scrollend', releaseJump, { once: true });
    jumpReleaseTimer = window.setTimeout(releaseJump, JUMP_RELEASE_FALLBACK_MS);
    // scroll-margin-top keeps the section start below the sticky tabs
    section.scrollIntoView({ behavior: getScrollBehavior(), block: 'start' });
    section.querySelector<HTMLElement>(SECTION_HEADING_SELECTOR)?.focus({ preventScroll: true });
    history.replaceState(history.state, '', `#${section.id}`);
  };

  tabLinks.forEach((tab) => tab.addEventListener('click', (event) => handleTabClick(event, tab)));
  observeLine();
  window.addEventListener('resize', observeLine);
};
