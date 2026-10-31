# FlavorView Console (web-fe) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `web-fe` into a Turborepo + yarn workspaces monorepo and build `apps/console`, the root console of FlavorView, with protected routes and full create / edit / delete flows against the API.

**Architecture:** Astro SSR (`@astrojs/node`, standalone) as a BFF: the browser only talks to the console server, which calls the GraphQL API with the root's access token kept in its own httpOnly cookies. A deny-by-default middleware validates the session against `me` on every request. Writes are Astro Actions validated with Zod. GraphQL operations live in `.graphql` files and their types are generated from the backend SDL.

**Tech Stack:** yarn 1.22 workspaces, Turborepo 2.11, Astro 7.4 (+ `astro/zod`, Zod 4), `@astrojs/node` 11, Tailwind CSS 4 (`@tailwindcss/vite`), GraphQL Code Generator 7 (`typescript`, `typescript-operations`, `typed-document-node`), Vitest 5, TypeScript strict.

**Spec:** `C:\Users\jeffersondev\Documents\webtest\web-fe\docs\superpowers\specs\2026-10-31-flavorview-console-design.md`

**Depends on:** the API plan `web-be/docs/superpowers/plans/2026-10-31-console-api.md` (new queries `restaurants`, `owners`, `categories`, `restaurantSummary`, `dashboardStats`, and the `removeRestaurant` / `isActive` changes) must be done and `web-be/src/schema.graphql` regenerated first.

## Global Constraints

- Two repos: `web-fe` never imports from `web-be`; the only link is GraphQL and the SDL file `../web-be/src/schema.graphql` read by codegen.
- Every GraphQL operation is a `.graphql` file in `apps/console/graphql/queries/` or `apps/console/graphql/mutations/`; types come only from `apps/console/graphql/generated/` (never written by hand, never edited).
- Zod only for forms and runtime input, always imported from `astro/zod` (Astro Actions require Astro's Zod 4).
- Tokens never reach browser JavaScript: console cookies `fv_console_at` and `fv_console_rt`, `httpOnly`, `sameSite: 'strict'`, `secure` when `import.meta.env.PROD`, `path: '/'`, expiry = the API's.
- The role always comes from the API (`me`), never from a cookie value or a decoded JWT.
- Only `/login` is public. `next` accepts only paths starting with `/` and not `//`.
- Protected responses send `Cache-Control: no-store`. `security.checkOrigin` stays enabled.
- Components only from `@flavorview/ui`; pages never build raw inputs/buttons. Every clickable element has `cursor-pointer`, visible focus, min height 44 px; colors via the console theme tokens (direction "A · Cálido": primary `#C2410C`, hover `#9A3412`, Plus Jakarta Sans), never raw hex in components.
- Every destructive action (remove restaurant, deactivate restaurant, deactivate owner) asks for confirmation naming what is affected; copy for deactivation: "El menú dejará de mostrarse y el owner no podrá entrar a su panel hasta que lo reactives".
- Every page has loading (SSR), error (message + retry link) and empty states; API errors are always shown (field-level when the message maps to a field, otherwise an alert).
- User rules (`~/.claude/rules/frontend.md`): arrow functions, English identifiers, UI copy in Spanish, no `any`, constants named, one component per file, no dead code.
- API URL from env `FLAVORVIEW_API_URL` (default dev `http://localhost:3000/graphql`); console dev port `4322`.
- No commits unless the user asks; tasks end with a checkpoint.

## Review Focus

1. Access token expires while the root is working: the next navigation or action refreshes once and continues; a failed refresh lands on `/login?next=<that page>` → test in Task 3.
2. An owner types valid credentials in the console: no console page renders and their API session is closed → test in Task 3.
3. `next=https://evil.com` or `next=//evil.com` after login goes to `/` → test in Task 3.
4. API down or returning a 500: pages show the error state with retry, never a stack trace or a blank page → test of `requestGraphQL` in Task 2 and the error state in Task 5.
5. A create/edit form rejected by the API (taken slug or email) keeps every typed value except passwords and shows the message under the field → test in Task 7.

---

### Task 1: Monorepo scaffold, shared configs and the console app shell

**Files:**
- Create: `package.json` (root: `"private": true`, `"workspaces": ["apps/*", "packages/*"]`, `"packageManager": "yarn@1.22.22"`, scripts `dev`, `build`, `lint`, `typecheck`, `test`, `codegen` → `turbo <task>`), `turbo.json` (tasks `build` with `dependsOn: ["^build"]` and outputs `dist/**`, `dev` persistent no cache, `typecheck`, `test`, `codegen` with outputs `apps/*/graphql/generated/**`), `.gitignore`
- Create: `packages/typescript-config/` (`base.json`: strict, `noUncheckedIndexedAccess`), `packages/tailwind-config/console.css` (Tailwind 4 `@theme` tokens: colors `primary`, `primary-hover`, `primary-soft`, `surface`, `background`, `foreground`, `muted`, `border`, `input-border`, `danger`, `danger-soft`, `ring`; font Plus Jakarta Sans; `@source` for `../../packages/ui`)
- Move: the current Astro app (`src/`, `public/`, `astro.config.mjs`, `tsconfig.json`) into `apps/console/`; replace its welcome page.
- Create: `apps/console/package.json` (name `console`, scripts `dev` `astro dev --port 4322`, `build`, `typecheck` `astro check`, `test` `vitest run`, `codegen`), `apps/console/astro.config.mjs` (`output: 'server'`, `adapter: node({ mode: 'standalone' })`, Tailwind vite plugin, `security: { checkOrigin: true }`), `apps/console/.env.example` (`FLAVORVIEW_API_URL=`)

**Interfaces:**
- Produces: workspace package names `@flavorview/typescript-config`, `@flavorview/tailwind-config`; `apps/console/src/styles/global.css` imports `@flavorview/tailwind-config/console.css`.

- [ ] **Step 1:** Create the files above and run `yarn install` at the root → succeeds, one `yarn.lock`, no `package-lock.json` left (delete the old one).
- [ ] **Step 2:** `yarn build` → Turborepo builds `console`; `yarn typecheck` → 0 errors; `yarn dev` serves `http://localhost:4322`.
- [ ] **Step 3: Checkpoint.**

### Task 2: GraphQL codegen and the typed API client

**Files:**
- Create: `codegen.ts` (root): `schema: '../web-be/src/schema.graphql'`, `documents: 'apps/console/graphql/**/*.graphql'`, generates `apps/console/graphql/generated/graphql.ts` with plugins `typescript`, `typescript-operations`, `typed-document-node`, `config: { enumsAsTypes: true, scalars: { DateTime: 'string' } }`
- Create: `apps/console/graphql/queries/me.graphql` (`Me`), `apps/console/graphql/mutations/sign-in.graphql` (`SignIn`), `refresh-session.graphql` (`RefreshSession`), `sign-out.graphql` (`SignOut`)
- Create: `packages/utils/` (`package.json` name `@flavorview/utils`, peer `astro`, deps `graphql`, `@graphql-typed-document-node/core`), `packages/utils/api-client.ts`, `packages/utils/api-error.ts`, `packages/utils/constans.ts` (keep the user's file name), `packages/utils/helpers.ts`
- Test: `packages/utils/api-client.spec.ts`

**Interfaces:**
- Produces: `requestGraphQL<TResult, TVariables>(document: TypedDocumentNode<TResult, TVariables>, variables: TVariables, options: { apiUrl: string; accessToken?: string; cookieHeader?: string }): Promise<GraphQLResponse<TResult>>` where `GraphQLResponse<TResult> = { data: TResult; setCookies: string[] }`. Sends `content-type: application/json` (the API's CSRF rule) and `Authorization: Bearer` when given; returns `response.headers.getSetCookie()`.
- Produces: `class ApiError extends Error { code: string; status?: number }` with codes from the API (`UNAUTHENTICATED`, `FORBIDDEN`, `BAD_REQUEST`, `NOT_FOUND`, `CONFLICT`, `INTERNAL_SERVER_ERROR`) plus `NETWORK_ERROR`; `requestGraphQL` throws it for the first GraphQL error or a failed fetch.
- Produces: `helpers.ts`: `formatMoney(amount: number, currency: 'NIO' | 'USD'): string` (es-NI locale), `formatDate(iso: string): string`.

- [ ] **Step 1: Write failing tests** (`fetch` mocked with `vi.stubGlobal`): returns `data` and `setCookies`; throws `ApiError` with `code: 'CONFLICT'` and the API message for `{ errors: [{ message: 'Email already in use', extensions: { code: 'CONFLICT' } }] }`; throws `NETWORK_ERROR` when `fetch` rejects; sends `Authorization: Bearer x` only when `accessToken` is given.
- [ ] **Step 2:** `yarn workspace @flavorview/utils vitest run` → FAIL.
- [ ] **Step 3:** Implement; add the `.graphql` documents; `yarn codegen` → `generated/graphql.ts` exports `MeDocument`, `SignInDocument`, `RefreshSessionDocument`, `SignOutDocument`.
- [ ] **Step 4:** tests PASS, `yarn typecheck` → 0 errors.
- [ ] **Step 5: Checkpoint.**

### Task 3: Session handling, middleware, login and logout

**Files:**
- Create: `apps/console/src/lib/auth/session-cookies.ts`, `apps/console/src/lib/auth/session-guard.ts`, `apps/console/src/lib/auth/safe-next-path.ts`, `apps/console/src/lib/api.ts`, `apps/console/src/middleware.ts`, `apps/console/src/actions/index.ts` (+ `auth.ts`), `apps/console/src/pages/login.astro`
- Test: `apps/console/src/lib/auth/session-guard.spec.ts`, `safe-next-path.spec.ts`

**Interfaces:**
- Produces: `readSessionTokens(cookies: AstroCookies): { accessToken?: string; refreshToken?: string }`, `writeSessionTokens(cookies, setCookies: string[]): void` (parses the API's `access_token` / `refresh_token` `Set-Cookie` values and expiries, stores them as `fv_console_at` / `fv_console_rt`), `clearSessionTokens(cookies): void`.
- Produces: `resolveConsoleSession(tokens, deps: { fetchMe(accessToken): Promise<MeUser>, refresh(refreshToken): Promise<{ setCookies: string[] }>, signOut(accessToken): Promise<void> }): Promise<SessionDecision>` with `SessionDecision = { kind: 'allow'; user; setCookies?: string[] } | { kind: 'login'; reason: 'no-session' | 'expired' } | { kind: 'forbidden' }`. Rules: no tokens → login; `me` UNAUTHENTICATED → one refresh then `me` again, failure → login (`expired`); role ≠ `ROOT` → `signOut` then `forbidden`; ROOT → allow.
- Produces: `toSafeNextPath(next: string | null): string` → the path if it starts with `/` and not `//`, else `'/'`.
- Produces: `api` helpers in `src/lib/api.ts`: `apiRequest(document, variables, context)` that reads the console tokens from `context.cookies` and calls `requestGraphQL` with `FLAVORVIEW_API_URL`.
- Produces: middleware: `/login` public (an allowed root there → redirect `/`); other paths → `resolveConsoleSession`; `login` → clear cookies + redirect `/login?next=<pathname+search>`; `forbidden` → clear cookies + redirect `/login?error=forbidden`; `allow` → `locals.user`, write refreshed cookies, set `Cache-Control: no-store`.
- Produces: actions `auth.signIn` (`accept: 'form'`, input `{ email: z.email(), password: z.string().min(1).max(72) }`; on success checks `me` is `ROOT` (otherwise `SignOut` and the forbidden message), writes tokens and returns `{ next }`; maps `UNAUTHENTICATED` to "Correo o contraseña incorrectos" and rate-limit errors to an alert) and `auth.signOut` (calls `SignOut`, clears cookies, redirect `/login`).
- Produces: `requireRoot(context: ActionAPIContext): Promise<MeUser>` in `src/lib/auth/require-root.ts` — runs `resolveConsoleSession` again and throws `ActionError({ code: 'UNAUTHORIZED' })` for `login` and `ActionError({ code: 'FORBIDDEN' })` for `forbidden`; every action of Tasks 7–8 calls it first. Test: `'rejects an owner'` and `'rejects a missing session'` in `require-root.spec.ts`.
- `login.astro` shows "Esta cuenta no tiene acceso a la consola" for `?error=forbidden`.

- [ ] **Step 1: Write failing tests** for `resolveConsoleSession`: `'sends to login without tokens'`; `'refreshes once when me is unauthenticated and allows a root'` (refresh called once, `setCookies` returned); `'sends to login when the refresh fails'` (`reason: 'expired'`); `'forbids an owner and closes its session'` (`signOut` called); `'allows a root'`. For `toSafeNextPath`: `'/restaurants?page=2'` kept; `'https://evil.com'`, `'//evil.com'`, `null` → `'/'`.
- [ ] **Step 2:** `yarn workspace console test` → FAIL.
- [ ] **Step 3:** Implement the libs, middleware, actions and login page (form with `FormField` + `Input` + `Button` from Task 4 can be stubbed with plain markup here and replaced in Task 4).
- [ ] **Step 4:** tests PASS; manual: with the API running, `/` without cookies redirects to `/login?next=%2F`; root credentials land on `/`; owner credentials show the forbidden message; deleting `fv_console_at` in devtools then navigating keeps the session (refresh); editing the cookie value to garbage sends to login.
- [ ] **Step 5: Checkpoint.**

### Task 4: UI kit (`@flavorview/ui`) and the console layout

**Files:**
- Create: `packages/ui/package.json` (name `@flavorview/ui`, `exports` per component), components in `packages/ui/src/`: `Button.astro` (props `variant: 'primary' | 'secondary' | 'danger'`, `type`, `disabled`, `loading`), `Input.astro`, `Select.astro` (props `options: { value: string; label: string }[]`), `DateInput.astro`, `Textarea.astro`, `Switch.astro`, `FormField.astro` (label, `required`, `helpText`, `error` with `role="alert"` and `aria-describedby`), `ConfirmDialog.astro` (native `<dialog>`, props `title`, `message`, `confirmLabel`, `formAction`, hidden fields), `Table.astro` + `EmptyState.astro`, `Pagination.astro` (props `pageInfo`, `buildHref(page)`), `Badge.astro` (`tone: 'success' | 'warning' | 'danger' | 'neutral'`), `Alert.astro`, `Card.astro`, `Icon.astro` (Lucide paths, stroke 1.5)
- Create: `apps/console/src/layouts/ConsoleLayout.astro`, `apps/console/src/components/Sidebar.astro` (Inicio `/`, Restaurantes `/restaurants`, Usuarios `/users`, Categorías `/categories`; `aria-current="page"` on the active one), `apps/console/src/components/UserMenu.astro` (name + chevron, dropdown with role and "Cerrar sesión" posting to `actions.auth.signOut`; closes on Escape and outside click; `aria-expanded`)
- Test: `packages/ui/src/__tests__/components.spec.ts` (Astro Container API)

**Interfaces:**
- Produces: the component props above; `ConsoleLayout` props `{ title: string }` and it reads `Astro.locals.user`.

- [ ] **Step 1: Write failing tests** with `experimental_AstroContainer`: `Button` with `loading` renders `disabled` and the spinner; every rendered `Button` has `cursor-pointer`; `FormField` with `error` links the control via `aria-describedby` and renders `role="alert"`; `Pagination` disables "Anterior" on page 1.
- [ ] **Step 2–4:** run → FAIL, implement, run → PASS; replace the stub markup in `login.astro` with the kit; `yarn typecheck` clean.
- [ ] **Step 5: Checkpoint.**

### Task 5: Dashboard

**Files:**
- Create: `apps/console/graphql/queries/dashboard-stats.graphql` (`DashboardStats`), `apps/console/src/pages/index.astro`

**Interfaces:**
- Consumes: `dashboardStats { activeRestaurants inactiveRestaurants totalDishes latestRestaurants { uuid name slug createdAt isActive status owner { email } } }`.

- [ ] **Step 1:** Add the document, `yarn codegen`.
- [ ] **Step 2:** Page: three cards (Restaurantes activos, Restaurantes inactivos, Platos), table "Últimos restaurantes" linking to `/restaurants/[uuid]`, empty state "Todavía no hay restaurantes" with a link to `/restaurants/new`, error state from `ApiError` with a "Reintentar" link.
- [ ] **Step 3:** `yarn typecheck`; manual: numbers match the API on an empty and a seeded database; stopping the API shows the error state.
- [ ] **Step 4: Checkpoint.**

### Task 6: Restaurants list and detail

**Files:**
- Create: `graphql/queries/restaurants.graphql` (`Restaurants`), `restaurant.graphql` (`Restaurant`), `restaurant-summary.graphql` (`RestaurantSummary`)
- Create: `apps/console/src/pages/restaurants/index.astro`, `apps/console/src/pages/restaurants/[uuid]/index.astro`, `apps/console/src/lib/restaurant-state.ts`
- Test: `apps/console/src/lib/restaurant-state.spec.ts`

**Interfaces:**
- Produces: `getRestaurantStateLabel(restaurant: { isActive: boolean; status: RestaurantStatus }): { label: string; tone: BadgeTone }` → `Activo` / success when both active; `Desactivado por el root` / warning when `isActive` is false; `Owner dado de baja` / danger when `status` is `INACTIVE` (both reasons when both apply).
- List: query params `search`, `state` (`active` | `inactive`), `page`; filter form is a GET form (shareable URL); rows link to the detail; empty state per filter.
- Detail: data (name, slug, menu URL `<web base>/menu/<slug>` placeholder until the web app exists, contact, currencies, exchange rate), owner (name, email, active), `RestaurantSummary` counts, state badges, actions: Editar, Activar/Desactivar, Eliminar (Task 7 wires them).

- [ ] **Step 1: Write failing tests** for `getRestaurantStateLabel` (the three cases + both reasons).
- [ ] **Step 2–3:** implement, `yarn codegen`, tests PASS.
- [ ] **Step 4:** manual: search with `%` returns literal matches; page beyond the last shows the empty state with a link back to page 1; unknown uuid shows "Restaurante no encontrado" (404 status).
- [ ] **Step 5: Checkpoint.**

### Task 7: Restaurant create, edit, activate/deactivate and remove

**Files:**
- Create: `graphql/mutations/create-restaurant.graphql`, `update-restaurant.graphql`, `remove-restaurant.graphql`
- Create: `packages/utils/schemas/restaurant.schema.ts`, `apps/console/src/actions/restaurants.ts`, `apps/console/src/components/RestaurantForm.astro`, `apps/console/src/pages/restaurants/new.astro`, `apps/console/src/pages/restaurants/[uuid]/edit.astro`, `apps/console/src/lib/form-errors.ts`
- Test: `packages/utils/schemas/restaurant.schema.spec.ts`, `apps/console/src/lib/form-errors.spec.ts`

**Interfaces:**
- Produces: `restaurantFieldsSchema` (Zod, mirrors the API DTO: `name` 1–150 trimmed; `slug` optional `^[a-z0-9]+(?:-[a-z0-9]+)*$` ≤160; `logoUrl` / `coverImageUrl` optional `https` URL ≤2048; `address`; `city` / `country` ≤100; `phone` ≤30; `currency` `NIO|USD`; `supportedCurrencies` non-empty unique, must include `currency`; `exchangeRate` > 0, ≤ 99999999.9999, max 4 decimals), `ownerSchema` (`firstName` / `lastName` 1–100, `email` lower-cased ≤255, `password` ≥12 with upper, lower and number, ≤72), `createRestaurantSchema = restaurantFieldsSchema + { owner }`, `updateRestaurantSchema = restaurantFieldsSchema.partial()`.
- Produces: `mapApiErrorToField(error: ApiError): { field?: string; message: string }` → `Email already in use` → `owner.email`; `Slug already in use by another restaurant` → `slug`; `The main currency must be one of the supported currencies` → `supportedCurrencies`; anything else → no field (alert).
- Produces actions (all start with `requireRoot(context)`): `restaurants.create` → `CreateRestaurant`, redirect to `/restaurants/<uuid>` with a success flash; `restaurants.update` (always sends `isActive` as stored so an edit never toggles it) → redirect to detail; `restaurants.setActive({ uuid, isActive })` → `UpdateRestaurant` with only `isActive`; `restaurants.remove({ uuid })` → `RemoveRestaurant`, redirect `/restaurants`.
- Forms keep every value on error except `owner.password`; first invalid field gets focus; submit button shows `loading` and is disabled while submitting (no double submit).
- Confirm dialogs: deactivate (copy from Global Constraints), remove ("Se eliminará <nombre> y la cuenta de su owner <correo>. El menú dejará de funcionar y esta acción no se puede deshacer desde la consola").

- [ ] **Step 1: Write failing tests**: schema rejects `currency: 'USD'` with `supportedCurrencies: ['NIO']`, rejects `password: 'corta'`, rejects `http://` logo, accepts a full valid input; `mapApiErrorToField` maps the three messages and leaves others unmapped.
- [ ] **Step 2–3:** run → FAIL, implement, `yarn codegen`, tests PASS.
- [ ] **Step 4:** manual against the API: create with owner → detail shows it and the owner can sign in to the API; repeated owner email → error under "Correo" and the form keeps its values; edit name of a deactivated restaurant → stays deactivated; deactivate → badge changes and the owner cannot sign in; reactivate; remove → back to the list, restaurant gone, the owner's email can be used for a new restaurant.
- [ ] **Step 5: Checkpoint.**

### Task 8: Users (owners) and Categories

**Files:**
- Create: `graphql/queries/owners.graphql`, `graphql/mutations/deactivate-owner.graphql`, `activate-owner.graphql`, `graphql/queries/categories.graphql`, `graphql/queries/restaurant-options.graphql` (first 100 restaurants: `uuid name`, for the category filter)
- Create: `apps/console/src/pages/users.astro`, `apps/console/src/pages/categories.astro`, `apps/console/src/actions/owners.ts`

**Interfaces:**
- Users page: query params `search`, `isActive`, `page`; columns name, email, restaurant (link to its detail), state badge, last login; action "Dar de baja" (confirm: "<nombre> no podrá entrar a su panel y el menú de <restaurante> dejará de mostrarse") / "Reactivar". Actions `owners.deactivate({ uuid })`, `owners.activate({ uuid })`, both `requireRoot`.
- Categories page: query params `restaurantUuid`, `page`; columns category, restaurant (link), active badge, dishes count; read only.

- [ ] **Step 1:** documents + `yarn codegen`; **Step 2:** pages and actions; `yarn typecheck`.
- [ ] **Step 3:** manual: deactivating an owner shows its restaurant as "Owner dado de baja" in Restaurantes and Inicio counts it as inactive; reactivate reverses it; categories filter by restaurant and counts match `myCategories` of that owner.
- [ ] **Step 4: Checkpoint.**

### Task 9: Whole-console verification

- [ ] **Step 1:** `yarn typecheck`, `yarn test`, `yarn build` at the root → all green.
- [ ] **Step 2:** With API + console running (`yarn build && node apps/console/dist/server/entry.mjs` to test the production build): type every console URL (`/`, `/restaurants`, `/restaurants/new`, a detail, an edit, `/users`, `/categories`) in a private window → each redirects to `/login?next=…`; with an owner session → forbidden message; response headers of protected pages include `Cache-Control: no-store`; no `fv_console_*` cookie is readable from `document.cookie`.
- [ ] **Step 3:** Run every flow of Tasks 5–8 once more on the production build and clean the test data in the database.
- [ ] **Step 4: Checkpoint.**
