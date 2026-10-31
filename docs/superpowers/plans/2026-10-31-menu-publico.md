# Menú público — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `apps/web` with `/menu/[slug]` exactly as the approved A · Carta design: splash → menu → dish sheet with 3D and "Ver en mi mesa".

**Architecture:**
- Astro 7 SSR app in the web-fe monorepo, reusing `packages/utils` (money and date helpers) and the tailwind-config pattern. It has no auth.
- The server reads `publicMenu(slug)` and renders the whole menu.
- Small vanilla client scripts handle the splash, tabs scrollspy, currency, the dish sheet, and lazy `<model-viewer>`.

**Tech Stack:** Astro 7 + @astrojs/node, Tailwind 4 tokens, GraphQL Codegen, `@google/model-viewer` (lazy), Vitest, Playwright (the existing `web-fe/e2e` harness).

**Spec:** `web-fe/docs/superpowers/specs/2026-10-31-menu-publico-design.md`. It is binding; read all of it.

**Visual reference:** `web-fe/docs/design/menu-bocetos/a-carta.html`, screens 0, 1, 2 and 3, including the user's latest tweaks:
- small currency switch on the cover, top right;
- no "Platos en 3D" chip;
- "Ver en mi mesa" as a small eye button over the dish image;
- the close X on the image, top right;
- no visible scrollbar in the sheet.

## Global Constraints

**Rules and scope**
- User rules: `C:\Users\jeffersondev\.claude\rules\frontend.md` (arrow functions, English identifiers and Spanish copy, no static consts in components or frontmatter, tokens only, a11y, 44 px targets).
- Tests and reviews cover ONLY the menu work (`apps/web` and the `PublicMenu.brandColor` change). Do not review, test or modify `apps/admin` or `apps/console` (the user is reviewing them manually); if a shared package must change, keep it backward compatible and say so.
- Never run state-changing git commands. Never touch ports 3000, 3011, 4322 or 4324.

**Port and URL**
- Port 4321 `--strictPort`.
- Route `/menu/[slug]`.
- Env: `FLAVORVIEW_API_URL`, declared like the other apps.

**Palette (A · Carta)**
- paper `#FBF8F3`, ink `#1F1A16`, ink-2 `#5C5249`, ink-3 `#8A7F74`, line `#EAE2D6`.
- Accent is the restaurant's `brandColor`, default `#B4441F`.
- Fonts: Fraunces 500/600 for titles and prices, Inter 400/500/600 for text, both with `font-display: swap`.

**Splash**
- Logo 104 px with rounded corners, or a brand-color square with the initial when there is no logo.
- Name below in Fraunces.
- A thin brand-color loader.
- Fades out (250 ms) when the logo and cover images have loaded or failed.
- Minimum 600 ms, maximum 2.5 s.
- First load per session only (sessionStorage key per slug).
- No JS means no splash.
- Respects `prefers-reduced-motion`.

**Currency**
- Default is the main currency.
- The choice persists in `localStorage` key `fv-currency:<slug>`.
- `exchangeRate` = units of the main currency per 1 unit of the secondary.
- Format: `C$ 480` / `US$ 13.11`, with tabular numbers.
- The switch only renders when `supportedCurrencies` has both.

**Caching:** `Cache-Control: public, s-maxage=60, stale-while-revalidate=300` on 200 responses; `no-store` on errors.

**Performance and quality budgets:** LCP < 2.5 s on Moto G-class over 4G emulation, CLS < 0.1, WCAG AA.

## Review Focus

1. **Brand color.** A restaurant with no logo, no cover and a light brand color must still look complete and legible. Covered by Task 4 unit tests (contrast fallback) and e2e.
2. **Unavailable dishes, empty categories and no-photo dishes.** No blank holes. Covered by Task 4.
3. **Sheet scroll lock and the back button.** Opening a dish then pressing back closes the sheet, not the page, and the menu scroll position is preserved. Covered by Task 4 e2e.
4. **Slow network or failing images.** The splash never exceeds 2.5 s and the menu stays usable. Covered by Task 4 e2e with throttling and blocked images.
5. **iOS vs Android AR.** The eye button shows only when AR is available. Quick Look needs `ios-src`; Android needs `ar-modes`. Covered by Task 4 unit test on the decision helper.

---

### Task 1 (web-be): `PublicMenu.brandColor`
- Add `brandColor: String` (nullable) to the `PublicMenu` model and map it in the menu service.
- Regenerate the SDL with the built app on a free port.
- Add one unit test in the existing menu service spec.
- Run `yarn -s test`, tsc and lint.

### Task 2 (web-fe): `apps/web` scaffold, data and states
- Scaffold:
  - the app, mirroring `apps/admin`'s config without auth or middleware;
  - `packages/tailwind-config/menu.css` with the palette tokens;
  - root codegen documents in `apps/web/graphql/queries/public-menu.graphql`;
  - turbo `env`.
- Loader `src/lib/menu/load-public-menu.ts`. It returns one of:
  - `{ menu }`;
  - `{ notFound }`, for a NOT_FOUND code;
  - `{ unavailable }`, for an inactive restaurant (check how the API answers that today, and map it);
  - `{ error }`, for network or 5xx.
- View helpers in `src/lib/menu/menu-view.ts`:
  - visible sections (categories with ≥ 1 dish);
  - initials;
  - brand-ink choice (white or dark text by contrast);
  - money formatting with conversion, reusing `packages/utils` `formatMoney`;
  - AR availability per dish.
- Page `/menu/[slug].astro`, covering four cases:
  - 404 page ("No encontramos este menú") with status 404;
  - unavailable page ("Este menú no está disponible por ahora");
  - error page ("No pudimos cargar el menú" + "Reintentar") with status 503;
  - the menu shell.
- `<head>`: title, description, OG image (the cover) and `theme-color` = brand.
- Cache headers as in the constraints.
- Check: typecheck/build; smoke against your own API on a free port.

### Task 3 (web-fe): splash and menu screen
- Splash, following the Global Constraints. Its script lives in `src/lib/menu/client/splash.ts`.
- Cover:
  - with the image: render it with fixed height, so there is no CLS;
  - without the image: a soft brand-tinted background.
- Small currency switch on the cover, top right:
  - about 24 px tall, 11.5 px text;
  - 44 px invisible hit area;
  - respects the safe area;
  - `aria-pressed`.
- Logo over the cover, then name and city.
- Sticky category tabs with scrollspy (IntersectionObserver). Tapping a tab scrolls smoothly, or instantly with reduced motion.
- Sections with name and description.
- Dish rows:
  - name, plus the "3D" mark when the dish has a model;
  - a 2-line description;
  - the price in the selected currency;
  - a 92 px photo on the right, or none, with no gap;
  - unavailable dishes dimmed, with "Agotado por hoy".
- Each row is a link to `?plato=<slug>`. That keeps the no-JS fallback: the server renders the sheet open.
- Check: screenshots at 360, 390 and 430 compared with the mockup.

### Task 4 (web-fe): dish sheet, 3D and AR
- The bottom sheet opens from `?plato=<slug>`, either server-rendered or by a client `history.pushState`.
- Closing works through the X (on the image, top right), back, a swipe down, and Esc.
- While the sheet is open:
  - the body scroll is locked and restored on close;
  - no visible scrollbar (`scrollbar-width: none` and `::-webkit-scrollbar`);
  - `overscroll-behavior: contain`;
  - focus is trapped and returned on close.
- Media area:
  - `<model-viewer>`, loaded lazily via dynamic import only when a dish with a model opens, with `camera-controls`, `ar`, `ar-modes="webxr scene-viewer quick-look"`, `ios-src` set to the usdz, the photo as `poster`, and "Gíralo con el dedo";
  - otherwise the large photo;
  - otherwise no media block.
- Small "Ver en mi mesa" eye button over the image, bottom right, in the brand color. It is visible only when `modelViewer.canActivateAR` is true, and calls `activateAR()`.
- Name, description, price with the "≈" equivalent, and options ("Elige 1" / "Opcional", "+ C$ 40").
- Check: an e2e smoke on mobile emulation.

### Task 5: tests (menu only) and a scoped review
- **Unit (Vitest)** in `apps/web`:
  - menu-view helpers: conversion both directions, rounding, single currency, contrast fallback for light brand colors, visible sections, AR decision, initials;
  - the splash timing rule (min/max) with fake timers;
  - currency persistence.
- **E2E** in `web-fe/e2e/menu/`, reusing the harness (own API, e2e DB, seeds a restaurant with dishes, options, a model and an unavailable dish):
  - QR URL → splash shows logo and name → menu;
  - tabs scrollspy and jump;
  - open a dish by tap and by deep link, then close with back and check the scroll position is kept;
  - no scrollbar and the background does not scroll;
  - the currency switch persists across a reload;
  - unavailable dish;
  - a restaurant without logo or cover;
  - 404;
  - inactive restaurant;
  - API down → 503 page;
  - JS disabled → the menu is readable;
  - slow 4G plus blocked images → the splash leaves by 2.5 s;
  - the eye button shown or hidden depending on AR support (stub `canActivateAR`).
- **Lighthouse-style check:** LCP and CLS within budget on 4G emulation.
- **Review:** one reviewer on the menu diff only (apps/web + the PublicMenu.brandColor change), then one fix round. Regression check limited to `apps/web` and any shared package it touched (`turbo run typecheck test build --filter=web...`) — NOT admin or console: the user is reviewing those two manually.
