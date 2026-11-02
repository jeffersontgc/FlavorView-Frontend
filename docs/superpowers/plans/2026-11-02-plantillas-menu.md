# Plantillas del menú, `restaurant_configs` e idiomas — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que el owner elija 1 de 10 plantillas del menú público (idénticas al boceto aprobado), con la configuración del restaurante en `restaurant_configs`, un plato destacado por analítica, platos agotados ocultos e interfaz del menú en es/en/zh/ru.

**Architecture:**
- **Backend**: mueve la configuración a una entidad 1 a 1. Los inputs GraphQL de crear/editar restaurante **siguen planos** y el servicio reparte los campos entre `restaurants` y `restaurant_configs`. Las salidas exponen `Restaurant.config`. El registro de `dish_view` va por EventEmitter.
- **`apps/web`**: `MenuShell` elige un componente de plantilla y toda la lógica común (datos, moneda, ficha, splash) se reutiliza.
- **Vista previa del owner**: es el menú real de `apps/web` en un `iframe`, servido por una ruta de vista previa con un token firmado. Así hay una sola fuente de verdad visual.

**Tech Stack:**
- NestJS 11, TypeORM (Postgres), GraphQL code-first, `@nestjs/event-emitter`, `@nestjs/jwt`, `@nestjs/throttler`, class-validator, `uuid`.
- Astro 7 SSR, Tailwind 4, `@fontsource`, `i18next`, graphql-codegen.
- Pruebas: Vitest y Playwright.

**Spec:** `web-fe/docs/superpowers/specs/2026-11-02-plantillas-menu-design.md`. Bocetos de referencia exacta: `web-fe/docs/design/menu-plantillas/plantillas.html` y `selector-owner.html`.

## Global Constraints

- **Las plantillas se construyen idénticas al boceto** (layout, tipografías, tamaños, radios, sombras, fondos). Solo el acento cambia por el color de marca.
- **Logo**: cuadrado con radio del 26%, nunca círculo. **Portada**: 16:9 o franja 39:17. **Foto de plato**: 4:3; las miniaturas usan el cuadrado central.
- **Nunca** se muestran horarios, "Abierto ahora" ni "Agotado por hoy". Los platos con `isAvailable = false` no salen en el menú público.
- **Selectores de idioma y moneda**: arriba a la derecha en todas las plantillas.
  - Idioma: botón con la bandera actual → menú solo de banderas (NI=es, US=en, CN=zh, RU=ru), en SVG.
  - Moneda: botón "C$" → "C$ / US$". Solo aparece con más de una moneda.
- **Idiomas**: `es` (por defecto), `en`, `zh`, `ru`. Solo se traduce la interfaz de `apps/web`, nunca el contenido del owner.
- **Valores fijos**:
  - Enum `MenuTemplate` = `clasica | impacto | galeria | retro | fresca | mosaico | feed | cristal | mercado | lateral`, por defecto `clasica`.
  - `FEATURED_DISH_WINDOW_DAYS = 30`.
  - Evento `analytics.dish-viewed`.
  - Cookie de idioma `fv_lang`.
- **Reglas del repo**:
  - `~/.claude/rules/nestjs.md` y `~/.claude/rules/frontend.md`: arrow functions, identificadores en inglés, nada declarado dentro del componente, sin números mágicos, sin `any`.
  - UUID con el paquete `uuid`.
  - El SDL y los tipos de codegen son generados: no se editan a mano.
- **Bases remotas**: nunca se tocan. Cualquier base desplegada (Render/Supabase) la borra y la vuelve a migrar el usuario antes de desplegar.
- **Sin commits** salvo que el usuario lo pida. El repo está en `main`; si pide commits, primero se crea una rama.
- **Pruebas y revisión: solo en la Fase F, al final, y solo después de preguntarle al usuario.** En las fases A–E cada tarea se verifica con typecheck, lint, build y comparación visual con el boceto. No se escriben pruebas en esas fases.

## Review Focus

Condiciones que el boceto no muestra y que más probablemente van a fallar. Cada una tiene su prueba en la Fase F.

1. **Color de marca muy claro** (p. ej. `#FFE8A0`) en Impacto, Fresca, Mercado y Mosaico: el texto sobre el color de marca debe usar `getBrandInk` y mantener el contraste AA.
2. **Plato o categoría sin foto** en las plantillas centradas en fotos (Galería, Mosaico, Feed, Mercado, Impacto, Retro): se aplica la regla del spec §5.2 y el diseño no se mueve.
3. **Nombres largos** (restaurante de 40 caracteres, plato de 60): sin desbordes ni texto encima del logo o de los selectores de la esquina.
4. **Caché por idioma**: dos peticiones seguidas con `Accept-Language` distinto nunca reciben el HTML del otro idioma.
5. **`dish_view` abusivo o inválido** (uuid de otro restaurante, plato oculto, ráfaga): se rechaza o se limita sin afectar el menú.

---

## Fase A — Backend (`web-be`)

### Task A1: `restaurant_configs`, migraciones y servicio de restaurante

**Files:**
- Create: `web-be/src/restaurant-configs/restaurant-configs.entity.ts`, `restaurant-configs.module.ts`, `services/restaurant-configs.service.ts`, `models/restaurant-config.model.ts` (si el entity no basta como ObjectType)
- Create: `web-be/src/utils/enums/menu-template.ts`
- Create: `web-be/src/database/migrations/1793425216000-create_restaurant_configs.ts`
- Modify: `web-be/src/database/migrations/1793425201000-create_restaurants.ts`, `1793425204000-create_dishes.ts`
- Delete: `1793425209000-add_brand_color_to_restaurants.ts`, `1793425210000-add_ar_dishes_to_restaurants.ts` (+ `.spec.ts`), `1793425215000-add_wifi_to_restaurants.ts` (+ `.spec.ts`), y `web-be/dist/`
- Modify: `web-be/src/restaurants/restaurants.entity.ts`, `services/restaurant.service.ts`, `utils/restaurant-wifi.ts`, `resolvers/owner-restaurant.resolver.ts`, `restaurants.module.ts`
- Modify: el resto de los lectores de los campos movidos: `auth/utils/session-revocation.ts`, `dish-scans/dish-scans.service.ts`, `users/services/users.service.ts`, `users/dto/owners-filter.input.ts`, `categories/services/categories.service.ts`. La lista sale de `grep -rlE "arDishesActive|arDishesLimit|supportedCurrencies|exchangeRate|wifiSsid|brandColor|\.isActive|\.currency" web-be/src`.
- Modify: `diagram_db.md` (raíz)

**Interfaces:**
- Produces:
  - `enum MenuTemplate { CLASICA='clasica', IMPACTO='impacto', GALERIA='galeria', RETRO='retro', FRESCA='fresca', MOSAICO='mosaico', FEED='feed', CRISTAL='cristal', MERCADO='mercado', LATERAL='lateral' }`, registrado como GraphQL `MenuTemplate`.
  - `RestaurantConfig` entity + `@ObjectType`, con los campos: `id`, `uuid`, `restaurantId`, `currency`, `supportedCurrencies`, `exchangeRate`, `isActive`, `arDishesActive`, `arDishesLimit`, `brandColor`, `menuTemplate`, `wifiSsid`, `wifiPassword`, `wifiSecurity`, `wifiHidden`, `createdAt`, `updatedAt`. Los 4 campos de Wi-Fi **sin `@Field`**.
  - `Restaurant.config: Relation<RestaurantConfig>` (`@OneToOne`, inverso). Se expone como `@Field(() => RestaurantConfig)`.
  - `RestaurantConfigsService.updateMenuTemplate(restaurantId: number, template: MenuTemplate): Promise<RestaurantConfig>`
  - `RestaurantConfigsService.findByRestaurantId(restaurantId: number): Promise<RestaurantConfig>` (lanza `NotFoundException`)
  - Los inputs `CreateRestaurantInput`, `UpdateRestaurantInput` y `UpdateMyRestaurantInput` **no cambian de forma**.

- [ ] **Step 1: Entity y enum.**
  - Tabla `restaurant_configs` con `restaurant_id` como FK única y `ON DELETE CASCADE`.
  - Enums Postgres `restaurant_configs_wifi_security_enum` y `menu_template_enum`.
  - Mismos largos y transformers que hoy en `restaurants.entity.ts` (`COLUMN_LENGTH`, `EXCHANGE_RATE_COLUMN`, `decimalTransformer`).
  - `menuTemplate` con default `MenuTemplate.CLASICA`.
- [ ] **Step 2: Migraciones** según spec §4.1.
  - `create_restaurants` sin `currency`, `supported_currencies`, `exchange_rate` ni `is_active`.
  - `create_dishes` agrega `"ar_slot_consumed_at" TIMESTAMP WITH TIME ZONE`.
  - Se borran las tres migraciones `add_*` con sus specs.
  - La migración nueva crea los dos enums y la tabla, con `down` que los borra en orden inverso.
- [ ] **Step 3: `RestaurantService`.**
  - `create`: en la misma transacción crea `RestaurantConfig` con `uuid: uuidv4()` y los campos de config del input.
  - Agrega `splitRestaurantInput(input): { restaurantFields, configFields }` en `restaurants/utils/split-restaurant-input.ts`. Es un helper puro que reparte por una lista constante `CONFIG_FIELDS`.
  - `update`: carga el restaurante con `relations: { config: true }`, valida la moneda contra la config y guarda las dos entidades en una transacción.
  - `toWifiColumns` escribe en la config.
  - Todo lugar que filtraba por `restaurant.isActive` pasa a `config.isActive`, con join en las queries del query builder (`findLiveBySlug`, `findServingMenuRefs`, `countByState`, `findPage`).
- [ ] **Step 4: Resolver del Wi-Fi del owner** (`OwnerRestaurant.wifi`): lee de `restaurant.config`.
- [ ] **Step 5: Verificar.**
  - Run: `cd web-be && npm run build && npm run lint`. Expected: sin errores. `src/schema.graphql` se regenera al arrancar.
  - Run: `cd web-be && npm run migration:run` contra la base local **recién recreada**. Si la base local tiene las migraciones viejas aplicadas, hay que **pedirle al usuario** que la borre y la vuelva a crear en pgAdmin (memoria: Postgres local, sin Docker). Después: `npm run seed:run`. Expected: migraciones aplicadas y seed sin errores; si el seed escribía columnas movidas, se ajusta en este paso.

### Task A2: `categories.icon`

**Files:**
- Modify: `web-be/src/categories/categories.entity.ts`, `dto/create-category.input.ts` (y el de update si existe aparte), `web-be/src/utils/constants.ts`
- Modify: `web-be/src/database/migrations/1793425203000-create_categories.ts` (columna `icon varchar(40) NULL`)

**Interfaces:**
- Produces:
  - `CATEGORY_ICONS` (readonly tuple de strings) en `utils/constants.ts`. Son nombres de Lucide que también deben existir en `packages/ui/src/icon-registry.ts` (Task C2).
  - `Category.icon: string | null`, `@Field(() => String, { nullable: true })`.
  - En los inputs: `@IsOptional() @IsIn(CATEGORY_ICONS) icon?: string | null`.

- [ ] **Step 1:** Columna en la migración y en la entity. Validación con `@IsIn` en los inputs.
- [ ] **Step 2:** Lista inicial (spec §4.2): `utensils, salad, soup, beef, drumstick, fish, shrimp, pizza, sandwich, egg-fried, croissant, cake-slice, ice-cream-cone, cookie, coffee, cup-soda, wine, beer, martini, citrus`. Se quita lo que no exista en `@lucide/astro` (comprobar con `ls web-fe/node_modules/@lucide/astro/icons`).
- [ ] **Step 3:** Verificar con `npm run build && npm run lint`.

### Task A3: `dish_view` por EventEmitter

**Files:**
- Modify: `web-be/package.json` (`@nestjs/event-emitter`), `web-be/src/app.module.ts` (`EventEmitterModule.forRoot()`)
- Create: `web-be/src/analytics_events/events/dish-viewed.event.ts`, `analytics_events/listeners/dish-viewed.listener.ts`, `analytics_events/repositories/analytics-events.repository.ts`, `analytics_events/dto/record-dish-view.input.ts`
- Modify: `analytics_events/services/analytics_events.service.ts`, `analytics_events/resolvers/analytics.resolver.ts`, `analytics_events.module.ts`, `analytics_events.entity.ts` (índice), `web-be/src/database/migrations/1793425207000-create_analytics_events.ts` (índice), `utils/constants.ts`

**Interfaces:**
- Produces:
  - `DISH_VIEWED_EVENT = 'analytics.dish-viewed'`
  - `class DishViewedEvent { restaurantId: number; dishId: number; sessionId: string; metadata: DishViewMetadata | null; occurredAt: Date }`, con `type DishViewMetadata = { platform: 'ios' | 'android' | 'other' }`
  - Mutación pública `recordDishView(input: RecordDishViewInput): Boolean`, con `RecordDishViewInput { slug: string (SLUG_PATTERN); dishUuid: string (@IsUUID('4')); sessionId: string (@IsUUID('4')); platform?: 'ios'|'android'|'other' }`. Siempre devuelve `true` si la entrada es válida, aunque el plato no se encuentre, para no revelar nada.
  - `AnalyticsEventsRepository.countDishViewsSince(restaurantId: number, since: Date): Promise<Array<{ dishId: number; views: number }>>`
  - `AnalyticsEventsService.recordDishView(event: DishViewedEvent): Promise<void>`

- [ ] **Step 1:** Instalar `@nestjs/event-emitter` (versión compatible con Nest 11, ya publicada) y registrarlo en `AppModule`.
- [ ] **Step 2: Resolver.**
  - Es `@Public()` y lleva `@Throttle` con un throttler propio `DISH_VIEW_THROTTLE = { limit: 60, ttl: 60_000 }` por IP.
  - Resuelve el plato visible del restaurante del slug con `DishesService` + `MenuService`; si no es visible, no emite.
  - Emite `DISH_VIEWED_EVENT` con `EventEmitter2.emit` y devuelve `true`.
- [ ] **Step 3: Listener.**
  - `@OnEvent(DISH_VIEWED_EVENT, { async: true })` → `service.recordDishView`.
  - `try/catch` con `new Logger(DishViewedListener.name).error(...)` y sin relanzar.
- [ ] **Step 4:** Índice `IDX_analytics_events_restaurant_type_created` en `(restaurant_id, event_type, created_at)`, en la migración y en la entity.
- [ ] **Step 5:** Verificar con `npm run build && npm run lint`. Prueba manual: llamar a la mutación desde el playground con un plato visible y comprobar la fila en `analytics_events`.

### Task A4: Menú público — plantilla, destacado, ícono, platos ocultos y vista previa

**Files:**
- Modify: `web-be/src/menu/models/public-menu.model.ts`, `menu/utils/to-public-menu.ts`, `menu/services/menu.service.ts`, `menu/resolvers/menu.resolver.ts`, `dishes/services/dishes.service.ts` (`findForMenu`)
- Create: `web-be/src/menu/utils/pick-featured-dish.ts`, `web-be/src/menu/services/menu-preview-token.service.ts`
- Modify: `web-be/src/restaurants/resolvers/restaurant.resolver.ts` (mutaciones del owner), `web-be/src/config/*` + `env.validation.ts` (`MENU_PREVIEW_TOKEN_SECRET`), `.env.example`

**Interfaces:**
- Consumes: `AnalyticsEventsRepository.countDishViewsSince` (A3), `RestaurantConfig` (A1), `Category.icon` (A2).
- Produces:
  - `PublicMenu.menuTemplate: MenuTemplate`, `PublicMenu.featuredDishUuid: string | null`, `PublicMenuCategory.icon: string | null`.
  - `PublicMenuDish.isAvailable` se elimina: ya no hace falta.
  - `pickFeaturedDish(visibleDishes: Array<{ id: number; uuid: string }>, views: Array<{ dishId: number; views: number }>): string | null`. Gana el de más vistas; en empate, el que va antes en `visibleDishes`; sin vistas, `visibleDishes[0]?.uuid ?? null`.
  - Mutación owner `updateMyMenuTemplate(template: MenuTemplate): RestaurantConfig`.
  - Mutación owner `createMenuPreviewToken: String`. Es un JWT firmado con `MENU_PREVIEW_TOKEN_SECRET`, `aud: 'menu-preview'`, `sub: restaurantUuid`, expira en `MENU_PREVIEW_TOKEN_TTL = '15m'`.
  - Query pública `menuPreview(token: String!, template: MenuTemplate!): PublicMenu`. Verifica el token y devuelve el menú del restaurante **sin exigir que esté activo**, con `menuTemplate` = el `template` pedido. Si no hay platos visibles, devuelve `categories: []`; los platos de ejemplo los pone `apps/web` (Task B8).

- [ ] **Step 1:** `findForMenu` filtra `isAvailable: true`. `toPublicMenu` arma las categorías solo con platos visibles, mapea `icon` y lee moneda, tasa, monedas aceptadas y `brandColor` de `restaurant.config`.
- [ ] **Step 2:** `MenuService.findBySlug` calcula `featuredDishUuid` solo si `config.menuTemplate === MenuTemplate.IMPACTO` (si no, `null`), con `since = now - FEATURED_DISH_WINDOW_DAYS días`.
- [ ] **Step 3:** El token de vista previa y la query `menuPreview` reutilizan la composición de `findBySlug` sin el chequeo `isServing`. La lógica común se extrae a un método privado; no se copia y pega.
- [ ] **Step 4:** `updateMyMenuTemplate` valida con `@IsEnum(MenuTemplate)` y lo protege el guard del owner existente.
- [ ] **Step 5:** Verificar con `npm run build && npm run lint`. En el playground: `publicMenu(slug)` devuelve `menuTemplate`, `icon` y no trae platos agotados.

---

## Fase B — Menú público (`web-fe/apps/web`)

### Task B1: Codegen, datos y esqueleto de plantillas

**Files:**
- Modify: `web-fe/apps/web/graphql/queries/public-menu.graphql` (+ `menuTemplate`, `featuredDishUuid`, `icon` de la categoría; − `isAvailable`). Se agrega la query `MenuPreview($token, $template)` con los mismos fragments. Se quita `PublicMenuWithoutGallery` solo si `load-public-menu.ts` deja de necesitarla (decisión del implementador; anótala).
- Run: `cd web-fe && yarn codegen`
- Modify: `web-fe/apps/web/src/lib/menu/menu-view.ts` (se quita la lógica de agotado), `components/menu/DishRow.astro`, `DishSheetContent.astro` (se quita "Agotado por hoy")
- Create: `web-fe/apps/web/src/lib/menu/templates/template-registry.ts`, `web-fe/apps/web/src/components/templates/` (una carpeta por plantilla)
- Modify: `web-fe/apps/web/src/components/MenuShell.astro`

**Interfaces:**
- Produces:
  - `type MenuTemplateKey = PublicMenu['menuTemplate']`
  - `TEMPLATE_FONTS: Record<MenuTemplateKey, readonly FontFace[]>`, con `type FontFace = { family: string; url: string; weight: string; style?: 'normal' | 'italic' }`. Los archivos salen de `@fontsource/*` vía `?url`.
  - `resolveTemplateKey(value: string | null | undefined): MenuTemplateKey` (desconocido → `'CLASICA'`)
  - `getDishPlaceholderInitial(name: string): string`, que reutiliza `getInitials`.
  - Contrato de **todo** componente de plantilla `components/templates/<key>/<Name>Template.astro`: `Props = { menu: PublicMenu; sections: MenuSection[]; openDish: MenuDish | null; closeHref: string; menuTitle: string }`. Renderiza todo lo que está detrás de la ficha y reutiliza `DishSheet`, `MenuSplash` y `MenuPicture`.

- [ ] **Step 1:** Codegen y quitar el estado de agotado.
- [ ] **Step 2:** `MenuShell` elige el componente por `resolveTemplateKey(menu.menuTemplate)` y conserva los `data-*` y el `inert` actuales.
- [ ] **Step 3:** `MenuLayout` precarga solo las fuentes de `TEMPLATE_FONTS[key]` (preload + `@font-face` con `font-display: swap`) en lugar de Fraunces/Inter fijas.
- [ ] **Step 4:** Instalar los paquetes `@fontsource` que falten: `anton`, `archivo-black`, `fredoka`, `nunito`, `outfit`, `dm-sans`, `bricolage-grotesque`, `caveat`, `plus-jakarta-sans`. Versión exacta ya publicada, como el resto del `package.json`.
- [ ] **Step 5:** Agregar presets a `MENU_IMAGE_PRESETS`:
  - `dishWide` (4:3, ~560 de ancho)
  - `dishCard` (4:3, ~320)
  - `dishSquare` (1:1, ~200)
  - `coverFull` (16:9)
  - `coverBand` (39:17; el `cover` actual)
  - Medidas y `sizes` según el ancho de cada uso en el boceto.
- [ ] **Step 6:** Verificar con `cd web-fe && yarn typecheck && yarn lint`.

### Task B2: Selectores de esquina (idioma + moneda)

**Files:**
- Create: `web-fe/apps/web/src/components/menu/CornerControls.astro`, `LanguageMenu.astro`, `CurrencyMenu.astro`, `web-fe/apps/web/src/components/menu/flags/{Nicaragua,UnitedStates,China,Russia}.astro`, `web-fe/apps/web/src/lib/menu/client/corner-menus.ts`
- Modify / Delete: `components/menu/CurrencySwitch.astro` (lo reemplaza `CurrencyMenu`), `lib/menu/client/currency-switch.ts` (reutiliza su lógica de guardar y aplicar la moneda)

**Interfaces:**
- Consumes: `currency-gate.js` y la lógica de `currency-switch.ts` (la moneda guardada en `localStorage`), `buildLanguageHref` (Task E1).
- Produces:
  - `CornerControls` con `Props = { mainCurrency: MenuCurrency; canSwitchCurrency: boolean; locale: Locale; currentUrl: URL; tone: 'light' | 'dark' }`. Posición absoluta arriba a la derecha con `env(safe-area-inset-*)`.
  - `tone` lo fija cada plantilla según su portada.

- [ ] **Step 1:** Botón compacto (área táctil de 44 px) + menú desplegable.
  - Se cierra al elegir, al tocar fuera y con Escape.
  - Flechas para recorrer las opciones.
  - `aria-expanded` y `aria-haspopup`.
  - Idioma: las opciones son enlaces `<a href="?lang=xx">` con `aria-label` en el idioma nativo. Moneda: botones.
- [ ] **Step 2:** Banderas en SVG simples, aspecto 4:3 y esquinas de 3 px.
- [ ] **Step 3:** Verificar con `yarn typecheck`. Prueba manual en la plantilla Clásica a 375 px.

### Task B3: Clásica

**Files:**
- Create: `web-fe/apps/web/src/components/templates/clasica/ClasicaTemplate.astro` (mueve lo que hoy arma `MenuShell`: `MenuCover`, `CategoryTabs`, `MenuSectionBlock`)
- Modify: `components/menu/MenuCover.astro` (el logo pasa a radio del 26%; la moneda sale de `CornerControls`)

- [ ] **Step 1:** Mover sin cambiar el aspecto actual, salvo el logo redondeado al 26% y `CornerControls` arriba a la derecha.
- [ ] **Step 2:** Verificar a 375 px contra el teléfono "1 · Clásica" de `plantillas.html`, con y sin portada o logo (el interruptor del boceto).

### Task B4: Tematización de la ficha del plato

**Files:**
- Modify: `components/menu/DishSheet.astro`, `DishSheetContent.astro`, `DishSheetMedia.astro`
- Create: `web-fe/apps/web/src/lib/menu/templates/sheet-themes.ts`

**Interfaces:**
- Produces: `SHEET_THEMES: Record<MenuTemplateKey, SheetTheme>`, con `type SheetTheme = { background: string; foreground: string; accent: string; onAccent: string; line: string; radius: string; buttonRadius: string; headingFont: string; headingWeight: string; headingSize: string; headingCase: 'none' | 'uppercase'; bodyFont: string; buttonBorder?: string; buttonShadow?: string }`.
  - Valores copiados de las variables `--s-*` de cada `.tN` del boceto.
  - `accent` usa `var(--brand)` donde el boceto usa el color de ejemplo.
- La ficha aplica el tema como variables CSS (`--sheet-*`) en su contenedor.

- [ ] **Step 1:** La ficha sigue funcionando igual (galería, visor 3D, AR, opciones, "≈", enlace directo, foco y scroll). Solo cambia el estilo.
- [ ] **Step 2:** El splash (`MenuSplash.astro`) toma el fondo y la tipografía del título de la plantilla activa. Se agrega `splashBackground` a `SheetTheme`, con el fondo de pantalla de cada `.tN` del boceto. El logo y el nombre no cambian.
- [ ] **Step 3:** Verificar abriendo la hamburguesa (3 fotos, 3D, opciones) en cada plantilla a medida que se construyen.

### Task B5: Impacto, Galería, Retro y Fresca

**Files:**
- Create: `components/templates/{impacto,galeria,retro,fresca}/*.astro` (un componente exportado por archivo; los subcomponentes salen a su propio archivo si pasan de ~250 líneas)
- Create: `web-fe/apps/web/src/lib/menu/templates/galeria-rhythm.ts`

**Interfaces:**
- Consumes: el contrato de B1, `CornerControls` (B2), `SHEET_THEMES` (B4), `featuredDishUuid`.
- Produces:
  - `buildGaleriaSlots(dishes: MenuDish[]): GaleriaSlot[]`, con `type GaleriaSlot = { kind: 'large'; dish: MenuDish } | { kind: 'pair'; dishes: [MenuDish, MenuDish] } | { kind: 'textList'; dishes: MenuDish[] }`.
    - Reglas: solo los platos con foto entran al ritmo `large, large, pair` (y se repite). Un cuadrado suelto al final pasa a `large`. Los platos sin foto van a un único `textList` al final.
  - `findFeaturedDish(menu: PublicMenu): MenuDish | null`

- [ ] **Step 1: Impacto.**
  - Bloque "RECOMENDADO" con `findFeaturedDish`; ese plato sigue también en su categoría.
  - Platos sin foto: bloque 4:3 con degradado de marca + inicial.
  - El texto sobre la marca usa `--brand-ink`.
- [ ] **Step 2: Galería** con `buildGaleriaSlots`. "Verlo en tu mesa" solo en los `large` con modelo 3D.
- [ ] **Step 3: Retro.** Platos sin foto: bloque 4:3 con degradado de marca + inicial.
- [ ] **Step 4: Fresca.** Platos sin foto: sin miniatura, el texto a todo el ancho.
- [ ] **Step 5:** Verificar cada una a 375 y 390 px contra su teléfono del boceto, con y sin portada o logo, y con un plato sin foto.

### Task B6: Mosaico, Feed, Cristal, Mercado y Lateral

**Files:**
- Create: `components/templates/{mosaico,feed,cristal,mercado,lateral}/*.astro`, `web-fe/apps/web/src/lib/menu/templates/mosaico-tiles.ts`, `feed-stories.ts`, `web-fe/apps/web/src/lib/menu/client/lateral-rail.ts`
- Modify: `packages/ui/src/icon-registry.ts` (los íconos de `CATEGORY_ICONS`, si Task C2 aún no los agregó; los comparten las dos tareas)

**Interfaces:**
- Produces:
  - `buildMosaicoTiles(dishes: MenuDish[]): { wide: MenuDish | null; tiles: MenuDish[]; textList: MenuDish[] }`. Los platos sin foto van a `textList`; `wide` es el primer plato con foto.
  - `buildFeedStories(sections: MenuSection[]): Array<{ sectionSlug: string; label: string; photoUrl: string | null; initial: string }>`. La foto es la del primer plato **con foto** de la sección.
  - `startLateralRail(): void`. Resalta la categoría visible con `IntersectionObserver` (con su cleanup) y hace scroll al tocarla.

- [ ] **Step 1: Mosaico.** Bloque de categoría con "N platos" (texto i18n con plural).
- [ ] **Step 2: Feed.**
  - Historias con `buildFeedStories`: foto en círculo o inicial.
  - Indicador "1/N" cuando hay varias fotos.
  - Platos sin foto: bloque 4:3 con degradado de marca + inicial.
- [ ] **Step 3: Cristal.**
  - Fondo con la portada difuminada (o el degradado de marca).
  - `@supports not (backdrop-filter: blur(1px))` → panel translúcido sólido con contraste AA.
  - Platos sin foto: sin miniatura.
- [ ] **Step 4: Mercado.** Platos sin foto: bloque 4:3 con degradado de marca + inicial. La etiqueta del precio usa el formato de moneda actual.
- [ ] **Step 5: Lateral.** `Icon` con `category.icon ?? 'utensils'`; platos sin foto, sin miniatura.
- [ ] **Step 6:** Verificar cada una igual que en B5.

### Task B7: Registro de `dish_view` desde el menú

**Files:**
- Create: `web-fe/apps/web/src/pages/api/dish-view.ts` (endpoint del mismo origen que reenvía al API), `web-fe/apps/web/src/lib/menu/client/dish-view.ts`
- Modify: `lib/menu/client/dish-sheet.ts` (dispara al abrir, incluido el enlace directo)

**Interfaces:**
- Consumes: la mutación `recordDishView` (A3).
- Produces: `trackDishView(slug: string, dishUuid: string): void`.
  - Usa `navigator.sendBeacon` y, si no está, `fetch` con `keepalive`.
  - `sessionId` con `uuid` v4 guardado en `sessionStorage` (`fv_session`).
  - Se desactiva cuando `<html data-preview>` está presente.
  - El endpoint responde `204` siempre y no expone errores.

- [ ] **Step 1:** Implementar las dos piezas. El endpoint pasa la IP real del cliente al API para el throttling (`X-Forwarded-For`, como ya haga el proyecto; revisar `api-client`).
- [ ] **Step 2:** Verificar manualmente: abrir un plato → aparece una fila en `analytics_events`.

### Task B8: Ruta de vista previa

**Files:**
- Create: `web-fe/apps/web/src/pages/vista-previa.astro`, `web-fe/apps/web/src/lib/menu/preview/sample-menu.ts`, `web-fe/apps/web/public/preview/*.webp` (6 fotos de ejemplo en 4:3, licencia Unsplash, con el crédito en `web-fe/apps/web/public/preview/CREDITS.md`)

**Interfaces:**
- Consumes: la query `MenuPreview` (A4).
- Produces:
  - Ruta `GET /vista-previa?token=<jwt>&template=<MenuTemplate>[&thumb=1]`.
  - Renderiza `MenuShell` con `<html data-preview>`, `noindex`, `Cache-Control: private, no-store`, **sin splash**, y `frame-ancestors` limitado al origen de `apps/admin` (`FLAVORVIEW_ADMIN_URL`, nueva variable en el `astro:env` de `web`).
  - `withSampleDishes(menu: PublicMenu): { menu: PublicMenu; isSample: boolean }`. Si `menu.categories` está vacío, inserta las categorías y platos de ejemplo de `sample-menu.ts` y conserva el logo, la portada, el color y el nombre del restaurante.
  - Si `isSample`, muestra el aviso "Vista con platos de ejemplo".
  - `thumb=1` oculta los selectores de esquina y desactiva la interacción.

- [ ] **Step 1:** Implementar. Token inválido o vencido → página simple "La vista previa expiró, vuelve a abrirla".
- [ ] **Step 2:** Verificar abriendo la ruta con un token generado en el playground.

---

## Fase C — Panel del owner (`web-fe/apps/admin`)

### Task C1: Tarjeta "Diseño del menú"

**Files:**
- Modify: `web-fe/apps/admin/graphql/queries/my-restaurant.graphql` (y los demás `.graphql` del admin que lean campos movidos: `home-summary`, `menu-studio`), y se agregan las mutaciones `UpdateMyMenuTemplate` y `CreateMenuPreviewToken`
- Run: `cd web-fe && yarn codegen`
- Modify: los lectores de campos movidos, que pasan a `restaurant.config.*`: `components/menu/DishForm.astro`, `DishInspector.astro`, `components/qr/BrandPanel.astro`, `components/restaurant/DetailsForm.astro`, `lib/menu/studio-page.ts`, `lib/qr/client/brand-studio.ts`, `lib/qr/menu-qr.ts`, `lib/qr/wifi-form.ts`, `lib/restaurant/restaurant-form.ts`, `pages/index.astro`, `pages/qr/imprimir.astro`, `pages/qr.astro`
- Create: `web-fe/apps/admin/src/components/restaurant/MenuDesignCard.astro`, `web-fe/apps/admin/src/lib/restaurant/menu-templates.ts` (lista ordenada de las 10 claves con su nombre visible), `web-fe/apps/admin/src/lib/restaurant/client/menu-design.ts`
- Modify: `web-fe/apps/admin/src/actions/restaurant.ts` (+ `saveMenuTemplate`), `pages/restaurante.astro`, `astro:env` del admin (`FLAVORVIEW_WEB_URL` ya existe)

**Interfaces:**
- Consumes: `createMenuPreviewToken`, `updateMyMenuTemplate` (A4) y la ruta `/vista-previa` (B8).
- Produces:
  - `MENU_TEMPLATE_OPTIONS: ReadonlyArray<{ key: MenuTemplate; label: string }>` en el orden 1–10: Clásica, Impacto, Galería, Retro, Fresca, Mosaico, Feed, Cristal, Mercado, Lateral.
  - Acción `restaurant.saveMenuTemplate({ template })`.

- [ ] **Step 1:** Codegen y migración mecánica de los lectores a `config` (`yarn typecheck` marca cada uso).
- [ ] **Step 2: `MenuDesignCard`, idéntica a `selector-owner.html`.**
  - `radiogroup` de 10 opciones. Cada miniatura es un `<iframe loading="lazy" tabindex="-1" aria-hidden="true">` de `/vista-previa?...&thumb=1`, escalado a 0.4643 y sin interacción.
  - Vista previa de 300×610 con un `iframe` interactivo.
  - Etiqueta "En uso", check en la seleccionada y "Guardar diseño" deshabilitado sin cambios.
  - Aviso "Listo: tu menú ya usa {nombre}" y error inline si falla.
  - "Ver mi menú" abre el menú en otra pestaña.
  - Sin JavaScript: radios + submit normal a la acción.
- [ ] **Step 3: Teléfono** (por debajo de `rail`): 2 columnas, y la vista previa se abre a pantalla completa al tocar una plantilla, con botón de cerrar.
- [ ] **Step 4:** El token se pide en el servidor al renderizar la página. Si vence mientras la página está abierta, la vista previa muestra el aviso de B8.
- [ ] **Step 5:** Verificar con `yarn typecheck && yarn lint` y comparación visual con el boceto en escritorio y a 390 px.

### Task C2: Ícono de categoría

**Files:**
- Modify: `web-fe/apps/admin/src/components/menu/CategoryForm.astro`, `lib/menu/category-form.ts`, `actions/categories.ts`, los `.graphql` de categorías del admin, `packages/ui/src/icon-registry.ts`
- Create: `web-fe/packages/utils/category-icons.ts` (la lista `CATEGORY_ICONS` del front, espejo de la del backend, con su etiqueta en español)

- [ ] **Step 1:** Selector accesible (grupo de radios con los íconos, nombre accesible y la opción "Sin ícono"). Guarda `icon` o `null`.
- [ ] **Step 2:** Verificar creando una categoría con ícono y viéndola en la plantilla Lateral.

---

## Fase D — Consola (`web-fe/apps/console`)

### Task D1: Lecturas y escrituras a `config`

**Files:**
- Modify: `apps/console/graphql/queries/{restaurant,restaurants,restaurant-summary,owners,dashboard-stats,categories}.graphql`, `src/components/RestaurantForm.astro`, `src/lib/restaurants/restaurant-form.ts`, `src/lib/restaurants/restaurants-view.ts`

- [ ] **Step 1:** Codegen y cambio mecánico a `config.*` en las lecturas. Las mutaciones siguen recibiendo los campos planos (A1), así que los formularios no cambian.
- [ ] **Step 2:** Verificar con `yarn typecheck && yarn lint` y crear y editar un restaurante en la consola local.

---

## Fase E — Idiomas (`web-fe/apps/web`)

### Task E1: i18next, resolución del idioma y caché

**Files:**
- Modify: `web-fe/apps/web/package.json` (`i18next`, versión exacta ya publicada)
- Create: `web-fe/apps/web/src/lib/i18n/i18n.ts`, `lib/i18n/resolve-locale.ts`, `src/locales/{es,en,zh,ru}.json`
- Modify: `pages/menu/[slug].astro`, `pages/vista-previa.astro`, `layouts/MenuLayout.astro` (`<html lang>`), `lib/menu/seo/*` (canónico sin `lang`, `noindex` cuando hay `?lang`), `lib/menu/constants.ts`

**Interfaces:**
- Produces:
  - `type Locale = 'es' | 'en' | 'zh' | 'ru'`
  - `resolveLocale(input: { queryLang: string | null; cookieLang: string | null; acceptLanguage: string | null }): Locale`, en el orden del spec §5.5.
  - `getTranslator(locale: Locale): TFunction`, con una instancia de i18next creada una sola vez por idioma.
  - `buildLanguageHref(currentUrl: URL, locale: Locale): string`
  - Cookie `fv_lang` (1 año, `SameSite=Lax`, sin `HttpOnly`), escrita cuando llega `?lang`.
  - Caché: si el idioma resuelto es `es` **y** no se resolvió por cookie, se mantiene `SHARED_CACHE_CONTROL` con `Vary: Accept-Language, Cookie`. Si no, `private, max-age=60`.

- [ ] **Step 1:** Implementar la resolución y la caché, y pasar `locale` y `t` desde la página a `MenuShell` y a las plantillas.
- [ ] **Step 2:** Pilas de fuentes de respaldo para `ru` y `zh` (spec §5.5), con `:lang(ru)` y `:lang(zh)` sobre las familias de cada plantilla. Sin descargar fuentes chinas.
- [ ] **Step 3:** Verificar con `yarn typecheck`, y que `curl -H "Accept-Language: ru" http://localhost:4321/menu/<slug>` devuelva `lang="ru"`.

### Task E2: Inventario y traducción de textos

**Files:**
- Modify: todos los componentes y scripts de `apps/web` con texto visible para el comensal: splash, pestañas y etiquetas accesibles, ficha, botones, estados (vacío, no encontrado, no disponible, vista previa vencida), frases de las plantillas, selectores y el aviso de platos de ejemplo.
- Modify: `src/locales/{es,en,zh,ru}.json`

- [ ] **Step 1:** Mover cada texto a una clave en inglés (`dishSheet.view3d`, `templates.fresca.tagline`, etc.).
  - El español queda escrito de forma natural (spec §2).
  - Plurales con `_one/_other` ("1 plato / N platos").
  - Los textos que se usan en el cliente se pasan por `data-*` o por un JSON pequeño incrustado, sin cargar i18next en el navegador.
- [ ] **Step 2:** Traducciones a `en`, `zh` (simplificado) y `ru` en un tono cercano. Los metadatos SEO, OG y JSON-LD quedan en español.
- [ ] **Step 3:** Verificar recorriendo una plantilla en cada idioma a 375 px, sin claves sin traducir ni textos cortados.

---

## Fase F — Pruebas y revisión (**solo después de preguntarle al usuario**)

> Al terminar la Fase E: **detenerse y preguntarle al usuario** si se empieza con las pruebas y la revisión. Las pruebas cubren solo lo construido (memoria: alcance por vista).

### Task F1: Pruebas del backend

**Files:**
- Test: `web-be/src/restaurants/services/restaurant.service.spec.ts`, `restaurants/utils/split-restaurant-input.spec.ts`, `restaurant-configs/services/restaurant-configs.service.spec.ts`, `analytics_events/listeners/dish-viewed.listener.spec.ts`, `analytics_events/resolvers/analytics.resolver.spec.ts`, `menu/utils/pick-featured-dish.spec.ts`, `menu/utils/to-public-menu.spec.ts`, `menu/services/menu.service.spec.ts`, `categories/dto/*.spec.ts`

- [ ] **Step 1: Escribir los casos.** Con `Test.createTestingModule` y repositorios mockeados:
  - `create` guarda el restaurante y la config en la misma transacción, con `menuTemplate = 'clasica'`.
  - `splitRestaurantInput({ name, currency, brandColor, slug })` → `{ restaurantFields: { name, slug }, configFields: { currency, brandColor } }`.
  - `updateMenuTemplate(1, MenuTemplate.FEED)` → la config devuelta tiene `menuTemplate === 'feed'`.
  - `icon: 'rocket'` falla la validación y `icon: 'coffee'` pasa.
  - `recordDishView`:
    - con un `dishUuid` de otro restaurante devuelve `true` y **no** emite;
    - con un plato oculto no emite;
    - con uno válido emite `DISH_VIEWED_EVENT` con `{ restaurantId, dishId, sessionId }`.
  - El listener: si `recordDishView` rechaza, el handler resuelve sin lanzar y llama a `Logger.error` (Review Focus 5).
  - `pickFeaturedDish([{id:1,uuid:'a'},{id:2,uuid:'b'}], [{dishId:2,views:5},{dishId:1,views:5}])` → `'a'` (empate: el primero del menú). Con `views: []` → `'a'`. Con `[]` → `null`.
  - `toPublicMenu` no incluye platos con `isAvailable: false` y oculta la categoría que se queda vacía.
  - `findBySlug` con plantilla `impacto` calcula el destacado; con `clasica`, `featuredDishUuid` es `null`.
  - `menuPreview` con un token de otra audiencia → `UnauthorizedException`. Con un restaurante inactivo → devuelve el menú.
- [ ] **Step 2:** Run `cd web-be && npm test`. Expected: todo en verde (las pruebas existentes que dependían de las columnas movidas se ajustan aquí).

### Task F2: Pruebas del frontend

**Files:**
- Test: `web-fe/apps/web/src/lib/menu/templates/galeria-rhythm.spec.ts`, `mosaico-tiles.spec.ts`, `feed-stories.spec.ts`, `template-registry.spec.ts`, `web-fe/apps/web/src/lib/i18n/resolve-locale.spec.ts`, `web-fe/apps/web/src/lib/menu/preview/sample-menu.spec.ts`, `web-fe/apps/admin/src/lib/restaurant/menu-templates.spec.ts`, `web-fe/e2e/menu-templates.spec.ts`

- [ ] **Step 1: Escribir los casos.**
  - `buildGaleriaSlots` con 5 platos con foto → `large, large, pair, large`. Con 4 con foto y 2 sin foto → `large, large, pair, textList(2)` (Review Focus 2).
  - `buildMosaicoTiles` con el primer plato sin foto → `wide` es el segundo.
  - `buildFeedStories` con una sección sin fotos → `photoUrl: null`, `initial` = primera letra.
  - `resolveTemplateKey('xyz')` → `'CLASICA'`.
  - `resolveLocale`:
    - `{queryLang:'ru', cookieLang:'en', acceptLanguage:'zh'}` → `'ru'`
    - `{null,'en','zh-CN'}` → `'en'`
    - `{null,null,'zh-CN,zh;q=0.9'}` → `'zh'`
    - `{null,null,'fr'}` → `'es'`
  - `withSampleDishes` con categorías vacías → `isSample: true` y conserva el `name` y el `brandColor` del restaurante.
  - E2E (Playwright, `web-fe/e2e`): para cada una de las 10 plantillas, el menú carga a 375 px sin desbordamiento horizontal y abre la ficha de un plato.
  - E2E: con `brandColor: '#FFE8A0'` el texto sobre la marca tiene contraste ≥ 4.5 (Review Focus 1).
  - E2E: con un restaurante de 40 caracteres y un plato de 60 no hay solapamiento con `CornerControls` (Review Focus 3).
  - E2E: dos peticiones con `Accept-Language` `en` y `ru` devuelven `lang` distinto y la cabecera de caché del §E1 (Review Focus 4).
- [ ] **Step 2:** Run `cd web-fe && yarn test && yarn e2e`. Expected: en verde.

### Task F3: Revisión

- [ ] **Step 1:** Despachar `code-reviewer` sobre el diff de las fases A–E, con las reglas `nestjs.md` y `frontend.md` y el spec como checklist. Alcance: solo lo construido.
- [ ] **Step 2:** Atender los hallazgos confirmados y volver a correr `npm test` / `yarn test`.
