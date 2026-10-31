# FlavorView Admin (owner panel) — Implementation Plan

**Goal:** the restaurant owner's panel (`apps/admin`) with a polished UI: Inicio, Menú (estudio), QR y marca, Restaurante.

**Design (approved by the user):** layout of mockup B "Cocina" with the palette of mockup A "Mesa".
Reference: `web-fe/docs/design/admin-bocetos/b-cocina-paleta-a.html` (open it; it is the visual spec: icon rail with tooltips, sticky top bar with breadcrumb + "En vivo" pill + search + primary "Plato", bento Inicio, three-pane Menú studio with inspector, QR y marca).
Palette (from A): bg `#FAF7F2`, surface `#FFFFFF`, surface-2 `#F4EFE7`, raise `#EEE7DC`, line `#E8E0D4`, line-2 `#D9CEBF`, ink `#1F1A16`, ink-2 `#5C5249`, ink-3 `#8A7F74`, brand `#B4441F` (hover `#9C3A19`), brand-soft `#F8E6DD`, ok `#2F6B3A` / `#E3F0E2`, warn `#8A5A00`, bad `#B42318` / `#FDE8E6`. Font: Manrope. Icons: lucide (stroke 1.75). Radius 10–14px.

**User decisions:**
- Images, logo and 3D models are pasted URLs for now (upload = phase 2). Show previews.
- `brand_color` is added now. The QR downloads as PNG and as one big printable card (QR with logo, restaurant name in the brand color, "Escanea para ver el menú" below). QR style B1: rounded modules in the brand color, extra-rounded corner squares, dot corner centers, logo centered in a soft-rounded square, error correction H, drawn in the browser with qr-code-styling. No logo → QR without logo. Encodes `{FLAVORVIEW_WEB_URL}/menu/{slug}`.
- No new tests and no per-task reviews during the build; tests and a full review at the end.

**QR — exact spec (chosen by the user; reproduce it, do not reinterpret).** Source mockups: `webtest/.superpowers/brainstorm/1047-1793432146/content/qr-style-v2.html` (B1) and `qr-text.html` (option 3). Library `qr-code-styling` (npm, same version line as `1.6.0-rc.1`), drawn client-side:
```js
{ width: SIZE, height: SIZE, data: MENU_URL, image: LOGO_OR_UNDEFINED,
  qrOptions: { errorCorrectionLevel: 'H' },
  imageOptions: { margin: 4, imageSize: 0.32, hideBackgroundDots: true },
  backgroundOptions: { color: '#ffffff' },
  dotsOptions: { type: 'rounded', color: BRAND },
  cornersSquareOptions: { type: 'extra-rounded', color: BRAND },
  cornersDotOptions: { type: 'dot', color: BRAND } }
```
The logo sits inside a square with a soft radius of 12% of its side (B1, rx 24 of 200): render the owner's logo URL into that rounded square (canvas/SVG clip) before passing it as `image`; no logo → no image. Card (option 3): white card, border `#e3e3e3`, radius 18px, padding 22/22/18, QR, then the restaurant name (14px, 600, brand color), then "Escanea para ver el menú" (12px, `#8a8f98`, letter-spacing .02em) — the caption is fixed, not editable. Reference implementation in the mockup `b-cocina-paleta-a.html` (bottom script).

**Architecture:** same as the console (read its spec `docs/superpowers/specs/2026-10-31-flavorview-console-design.md` §6.2–6.4): BFF, browser never calls the API, httpOnly cookies `fv_admin_at` / `fv_admin_rt`, deny-by-default middleware that requires role OWNER (root → forbidden + sign out), Astro Actions validated with Zod, each guarded by `requireOwner`. Port 4324 `--strictPort`. Reuse `packages/ui` (themed by tokens) and `packages/utils`; generic auth code is extracted from the console into a shared package instead of copied.

---

### Task 1 (web-be): API for the owner panel
- `brand_color` on restaurants: new migration (`varchar(7)`, nullable), entity column, `Restaurant.brandColor: String` (nullable) in GraphQL, `brandColor` in `UpdateMyRestaurantInput` validated `^#[0-9A-Fa-f]{6}$`.
- `myMenuStats` (OWNER) → `MenuStats { dishesCount availableDishesCount unavailableDishesCount dishesWithModelCount dishesWithoutImageCount categoriesCount hiddenCategoriesCount recentDishes(limit 5, by updatedAt desc) }` with SQL COUNTs, excluding soft-deleted rows and dishes of deleted categories.
- Check the owner can do everything the panel needs with the existing operations (myRestaurant, myCategories, myDishes(filter categoryUuid), myDish, create/update/remove for categories, dishes, options and option items, updateMyRestaurant incl. reorder through `sortOrder`). Report any gap.
- Live check against Postgres, regenerate `src/schema.graphql`.

### Task 2 (web-fe): `apps/admin` scaffold, auth and shell
- App, codegen for admin documents, `packages/tailwind-config/admin.css` with the palette tokens, shared auth package extracted from the console (console behavior unchanged).
- Login page (owner), middleware, `requireOwner`, sign out, layout: icon rail (Inicio, Menú, QR y marca, Restaurante) with tooltips and mobile bottom bar, top bar (breadcrumb, "En vivo" pill when the restaurant is active, search placeholder hidden until it works, "Plato" button), user menu.
- States when the restaurant is deactivated by root or the owner is inactive: the API rejects sign-in; show the right message.

### Task 3: Inicio (bento) from `myMenuStats` + `myRestaurant`
- Hero tile (3D call to action), QR tile (live QR, menu URL, copy link, download PNG), stat tiles (visibles, categorías / ocultas, agotados, tipo de cambio), "Necesitan atención" (sin foto, agotados), "Editados recientemente". Loading, empty and error states.

### Task 4: Menú (estudio)
- Categories pane: create, rename, description, hide/show, reorder (accessible up/down, not drag-only), delete with confirm (says how many dishes it has).
- Dishes grid per category: card with photo, name, price, option count, AR badge, Agotado badge; "Nuevo plato" card.
- Inspector: edit name, price (main currency + converted equivalent), description, category, image URL with preview, `.glb` / `.usdz` URLs with a `<model-viewer>` preview, available switch, slug; options editor (groups with required/min/max, items with additional price, reorder, delete); delete dish with confirm. Mobile: inspector becomes a full-screen sheet.

### Task 5: QR y marca + Restaurante
- QR y marca: brand color (suggested swatches + custom picker, contrast check vs white text), logo URL with preview, live QR card, download PNG and printable card (PDF via a print page).
- Restaurante: name, slug (warn that changing it breaks printed QRs), contact, currencies and exchange rate (with the converted example).

### Task 6: Verification on the production build
- Route protection as in console Task 9 (owner only, root forbidden, no cookie readable, no-store, open redirect), every flow once, clean test data.

### Then: owed tests + final whole-branch review.
