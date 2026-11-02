# Plantillas del menú público, configuración del restaurante e idiomas — diseño

Fecha: 2026-11-02 · Repos: `web-be` + `web-fe` (`apps/web`, `apps/admin`, `apps/console`, `packages/*`) · Estado: para aprobación

## 1. Intención

Cada restaurante es distinto: una cafetería, una fritanga, un sushi bar o un restaurante formal no quieren verse igual. Hoy el menú público tiene un solo diseño, "Carta". El objetivo es que el owner elija entre **10 plantillas visualmente muy distintas**, sin atarlas a un tipo de comida, y que el comensal vea su menú con esa plantilla, con el color de marca, el logo y la portada del restaurante.

Junto con esto:
- La configuración del restaurante pasa a una tabla propia.
- El menú público deja de mostrar los platos agotados.
- La interfaz del menú público se traduce a 4 idiomas.

## 2. Decisiones del usuario

- **Las 10 plantillas se construyen exactamente como el boceto aprobado, sin reinterpretarlas.**
  - Referencia: `web-fe/docs/design/menu-plantillas/plantillas.html`, que es una copia de `plantillas-v6.html`.
  - Hay que respetar el layout, las tipografías, los tamaños, los radios, las sombras y los fondos de cada una.
  - Plantillas:
    1. Clásica
    2. Impacto
    3. Galería
    4. Retro
    5. Fresca
    6. Mosaico
    7. Feed
    8. Cristal
    9. Mercado
    10. Lateral
  - Se descartaron durante la exploración: Gourmet, Suave, Minimal, Nocturna, Revista y Vitrina.
- **El color de marca del owner reemplaza el acento de ejemplo de cada plantilla.**
  - La vista del selector muestra el efecto con #1E3A2F.
- **Medidas de imagen reales.** Toda plantilla las respeta (ver `packages/utils/restaurant-image-specs.ts`):
  - **Logo**: 1:1. Siempre se muestra como cuadrado con esquinas redondeadas (radio del 26%), **nunca como círculo**, porque solo el 80% central del logo está garantizado.
  - **Portada**: 16:9. Se muestra completa en 16:9 o en la franja central 39:17. Nunca se recorta en cuadrado ni en vertical.
  - **Foto del plato**: 4:3, hasta 5 fotos. Las fotos grandes van en 4:3 y las miniaturas usan el cuadrado central.
- **Sin portada o sin logo**: la portada se reemplaza por el degradado del color de marca (como el `cover-tint` actual) y el logo por la inicial sobre el color de marca. El boceto lo muestra con el interruptor "Sin portada ni logo".
- **No se muestran horarios ni "Abierto ahora"** en ningún lugar. Donde el boceto tenía horario, va la ciudad y el país.
- **Los platos no disponibles (`is_available = false`) no aparecen en el menú público.** Se elimina "Agotado por hoy". Si una categoría se queda sin platos visibles, también se oculta (como ya pasa hoy con las categorías vacías).
- **Selector en el panel del owner**: tarjeta "Diseño del menú" en la página **Restaurante**, como el boceto `web-fe/docs/design/menu-plantillas/selector-owner.html`.
  - 10 miniaturas pintadas con la marca, el logo y la portada del restaurante.
  - Vista previa del tamaño de un teléfono, en la que se pueden tocar los platos.
  - Etiqueta "En uso" en la plantilla publicada.
  - "Guardar diseño" se activa solo si cambió la elección.
  - Aviso "Listo: tu menú ya usa …".
  - Botón "Ver mi menú".
- **Impacto, plato destacado**: se elige por analítica. Es el plato visible con más aperturas de su ficha en los **últimos 30 días**; si no hay datos, el primer plato visible del menú.
  - La etiqueta dice **"RECOMENDADO"**, no "EL MÁS PEDIDO", porque el sistema no registra pedidos.
- **Lateral, íconos de categoría**: **el owner elige el ícono de cada categoría** de una lista corta. Si no elige ninguno, se usa uno genérico de cubiertos.
- **Nueva tabla `restaurant_configs`** con la configuración. Los datos actuales no importan: la base se borra y las migraciones se vuelven a correr.
- **Idiomas**: solo en `apps/web`, en español (por defecto), inglés, chino simplificado y ruso.
  - **Se traduce solo el texto fijo de la interfaz**: botones, "Ver en 3D", etiquetas, estados vacíos y de error, y las frases fijas de cada plantilla.
  - **No se traducen** los nombres ni descripciones de platos y categorías, ni el nombre del restaurante: todo lo que escribe el owner.
  - Librería: `i18next`.
- **No hay fase aparte de "humanizar textos"**: los textos del menú quedan escritos de forma natural al pasarlos a los archivos de traducción.
- **Orden de trabajo**: plantillas → idiomas → pruebas y revisión al final, solo de lo construido.

## 3. Alcance

**Incluye**
- `web-be`:
  - Entidad y migración `restaurant_configs`.
  - Limpieza de las migraciones de `restaurants`.
  - Campo `icon` en `categories`.
  - Enum `MenuTemplate`.
  - Mutación del owner para guardar la plantilla.
  - Registro de aperturas de plato (`dish_view`).
  - Cálculo del plato destacado.
  - El menú público deja de devolver los platos no disponibles.
- `web-fe/apps/web`:
  - Las 10 plantillas.
  - Ficha del plato tematizada por plantilla.
  - Registro de `dish_view`.
  - i18next con 4 idiomas y selector de idioma.
- `web-fe/apps/admin`:
  - Tarjeta "Diseño del menú" en Restaurante.
  - Selector de ícono en el formulario de categoría.
  - Adaptar las lecturas y escrituras de la configuración, que se mueve de tabla.
- `web-fe/apps/console`: adaptar donde root crea o edita restaurantes (monedas, tasa, AR, activo), que ahora vive en `config`.
- Regenerar los tipos de GraphQL (codegen) en las tres apps.

**No incluye**
- Traducir el contenido del owner, `admin` o `console`.
- Rutas por idioma (`/en/...`).
- Horarios del restaurante.
- Pedidos.
- Plantillas creadas por el owner ni colores por plantilla distintos del color de marca.

## 4. Datos (`web-be`)

### 4.1 `restaurant_configs` (1 a 1 con `restaurants`)

- `id` (serial, PK) y `uuid` (uuid, único), como el resto de las tablas (memoria: uuid con el paquete `uuid`).
- `restaurant_id` (FK única a `restaurants`, `ON DELETE CASCADE`).
- **Se mueven aquí desde `restaurants`**:
  - `currency`
  - `supported_currencies`
  - `exchange_rate`
  - `is_active`
  - `ar_dishes_active`
  - `ar_dishes_limit`
  - `brand_color`
  - `wifi_ssid`, `wifi_password`, `wifi_security` (enum `WPA | WEP | NONE`), `wifi_hidden`
- **Nuevo**: `menu_template`, enum `menu_template_enum`, `NOT NULL DEFAULT 'clasica'`. Valores: `clasica`, `impacto`, `galeria`, `retro`, `fresca`, `mosaico`, `feed`, `cristal`, `mercado`, `lateral`.
- `created_at` y `updated_at`.
- **Se crea siempre junto con el restaurante**, en la misma transacción (reglas NestJS §6). Ningún restaurante existe sin config.
- **Lo que queda en `restaurants`**: identidad y estado.
  - `name`, `slug`, `logo_url`, `cover_image_url`, `address`, `city`, `country`, `phone`
  - `status`: sigue aquí; es la regla de un solo owner, que pone el restaurante inactivo al desactivar al owner.
  - fechas y `deleted_at`.
- **Migraciones**:
  - `create_restaurants`: se le quitan las columnas que se mueven.
  - Se eliminan `add_brand_color_to_restaurants`, `add_ar_dishes_to_restaurants` y `add_wifi_to_restaurants`, junto con sus `.spec.ts`.
  - `dishes.ar_slot_consumed_at`, que hoy crea `add_ar_dishes`, pasa a `create_dishes`.
  - Nueva migración `create_restaurant_configs`, con su `down`.
  - Se limpia `web-be/dist` para que no queden migraciones viejas compiladas.
  - **Aplica a todos los entornos** (decisión del usuario: estamos en pruebas y la base se borra). Cualquier base ya desplegada (Render/Supabase) debe borrarse y volver a migrarse **antes** de desplegar este cambio. El borrado lo hace o lo confirma el usuario en su momento; el constructor no toca bases remotas.
- **GraphQL**:
  - `Restaurant.config: RestaurantConfig` para owner y root. Los campos del Wi-Fi siguen sin `@Field` público: se leen solo por el resolver del owner, como hoy.
  - El modelo público del menú **mantiene su forma actual**: `currency`, `exchangeRate`, `supportedCurrencies` y `brandColor` siguen a nivel de `PublicMenu`, ahora leídos desde la config.
  - Se agregan a `PublicMenu`:
    - `menuTemplate`
    - `featuredDishUuid` (nullable)
    - `icon` en cada categoría.
- `diagram_db.md` se actualiza.

### 4.2 `categories.icon`

- Columna `icon`, varchar nullable, validada contra una lista cerrada `CATEGORY_ICONS`: unos 20 íconos de comida de la librería del proyecto, que deben estar en `packages/ui/src/icon-registry.ts`.
  - Lista sugerida: utensils, salad, soup, beef, drumstick, fish, shrimp, pizza, sandwich, egg-fried, croissant, cake-slice, ice-cream-cone, cookie, coffee, cup-soda, wine, beer, martini, citrus.
  - El constructor la ajusta a lo que exista en la librería.
- `null` → ícono genérico `utensils`.
- Se expone en las queries del owner y en la del menú público.

### 4.3 Registro de aperturas (`dish_view`)

- Hoy `AnalyticsEventsModule` tiene la entidad, pero el servicio y el resolver están vacíos. Hay que implementar el registro.
- **Qué se registra**: un evento `dish_view` cada vez que un comensal abre la ficha de un plato, incluida la apertura por enlace directo `?plato=`. Lleva `restaurant_id`, `dish_id`, `session_id` y `metadata` mínima (dispositivo y plataforma, sin datos personales).
- **Endpoint público** (sin login):
  - Valida el slug y el `dishUuid` (`@IsUUID()`), y que el plato pertenezca a ese restaurante y sea visible.
  - Throttling propio (reglas NestJS §4).
  - Responde rápido y nunca rompe el menú.
- **Cliente**:
  - Dispara y olvida (`sendBeacon` o `fetch keepalive`).
  - `session_id` aleatorio (`uuid` v4) en `sessionStorage`.
  - Sin cookies de seguimiento.
  - Si falla, no se muestra nada al comensal.
- **Con eventos internos (`@nestjs/event-emitter`, decisión del usuario)**. Hoy no está instalado; se agrega `EventEmitterModule.forRoot()` en `AppModule`.
  - El endpoint público solo valida y emite `analytics.dish-viewed` (`EventEmitter2.emit`) con un payload tipado (`DishViewedEvent`: `restaurantId`, `dishId`, `sessionId`, `metadata`, `occurredAt`), y responde de inmediato.
  - `AnalyticsEventsModule` escucha con `@OnEvent('analytics.dish-viewed', { async: true })` y guarda la fila mediante su servicio y su repositorio.
  - El listener lleva `try/catch` propio, registra el error con `Logger` y **no relanza** (reglas NestJS §3: un error de analítica nunca tumba el proceso ni afecta al comensal).
  - El nombre del evento y el payload viven en una constante y una clase compartidas. Nada de strings repetidos.
  - Así el menú no depende del módulo de analítica (reglas NestJS §1, eventos para desacoplar). Más adelante se podrán emitir `ar_open` y `currency_switch` por el mismo camino, pero eso no entra en este alcance.
  - Prueba: el endpoint emite el evento correcto; el listener guarda la fila y, si el guardado falla, no relanza.
- **CORS**: no se abre de forma amplia. Lo preferido es un endpoint del propio `apps/web` (mismo origen) que reenvía al API. El constructor decide el detalle.
- Índice compuesto en `analytics_events (restaurant_id, event_type, created_at)`.

### 4.4 Plato destacado (Impacto)

- `featuredDishUuid` se calcula en el servicio del menú público con una query en el repositorio de analítica (reglas NestJS §1: el query builder vive en el repositorio).
- Lógica: el plato **visible** (disponible y en categoría activa) con más `dish_view` en los últimos 30 días. Si hay empate, gana el que va antes en el menú. Si no hay eventos, el primer plato visible.
- Solo hace falta para Impacto, pero devolverlo siempre simplifica. El constructor puede calcularlo solo cuando la plantilla es `impacto`.
- Constante `FEATURED_DISH_WINDOW_DAYS = 30`.

### 4.5 Menú público sin platos no disponibles

- `findForMenu` o `toPublicMenu` excluyen `is_available = false`.
- Un `?plato=<slug>` de un plato oculto se comporta como un plato inexistente: abre el menú sin ficha.
- Los datos estructurados de SEO y el sitemap tampoco los incluyen.

### 4.6 Mutaciones

- **Owner**: `updateMyMenuTemplate(template: MenuTemplate)` devuelve la config.
  - Lo que hoy edita el owner (color de marca, Wi-Fi) sigue funcionando: ahora escribe en la config.
- **Root**: crear y editar restaurante (moneda, tasa, monedas, AR, activo) escribe en la config.

## 5. Menú público (`apps/web`)

### 5.1 Estructura

- `MenuShell` elige la plantilla según `menu.menuTemplate`, con `clasica` como respaldo ante un valor desconocido.
- Cada plantilla es un conjunto de componentes en su propia carpeta (p. ej. `components/templates/impacto/`), con sus estilos en el ámbito de la plantilla.
- La lógica común se reutiliza en todas:
  - `menu-view.ts`, `MenuPicture`, presets de imagen
  - secciones visibles, conversión de moneda, `buildDishHref`
  - hoja del plato, visor 3D y AR, splash
  - Las plantillas solo cambian la presentación.
- Reglas frontend: un componente por archivo, nada de datos ni helpers dentro del componente, sin números mágicos.
- **Clásica** es el diseño actual, ya en este esquema. **No debe cambiar** respecto de lo que hay hoy, salvo dos cosas: quitar "Agotado por hoy" y usar el logo como cuadrado redondeado.
- **Tipografías**:
  - Se cargan **solo las de la plantilla activa**, autoalojadas con `@fontsource`, como ya se hace con Fraunces e Inter. Nunca desde Google Fonts en tiempo de ejecución.
  - `font-display: swap`.
  - Fuentes por plantilla:

| Plantilla | Tipografías |
|---|---|
| Clásica | Fraunces + Inter |
| Impacto | Anton + Inter |
| Galería | Inter |
| Retro | Archivo Black + Inter |
| Fresca | Fredoka + Nunito |
| Mosaico | Outfit |
| Feed | Inter |
| Cristal | DM Sans |
| Mercado | Bricolage Grotesque + Caveat |
| Lateral | Plus Jakarta Sans |

- **Imágenes**: cada uso del boceto se mapea a un preset de `MENU_IMAGE_PRESETS`. Se agregan los presets que falten (p. ej. foto de plato 4:3 a ancho completo, miniatura 4:3, portada 16:9 completa), siempre en AVIF/WebP con `srcset`, ancho y alto declarados (sin CLS) y lazy fuera de la primera pantalla.

### 5.2 Reglas de cada plantilla

En todo lo que no esté aquí, manda el boceto.

- **Clásica**:
  - Portada en 39:17.
  - Logo encima de la portada.
  - Pestañas de categorías.
  - Lista con miniatura cuadrada.
- **Impacto**:
  - Portada 16:9 fundida con el color de marca.
  - Logo inclinado tipo sticker.
  - Pestañas en mayúsculas.
  - Bloque "RECOMENDADO" con el plato destacado. Ese plato **sigue apareciendo también en su categoría**, como en el boceto.
  - Tarjetas con miniatura 4:3.
- **Galería**:
  - Portada 16:9 con el logo y el nombre encima.
  - Barra segmentada de categorías.
  - Ritmo por categoría: grande (4:3), grande, par de cuadrados, y se repite. Si sobra un cuadrado suelto, pasa a grande.
  - El botón "Verlo en tu mesa" va en las fotos grandes de los platos con 3D.
- **Retro**:
  - Franja a cuadros.
  - Portada 16:9 enmarcada.
  - Logo como sello cuadrado inclinado.
  - Tarjetas con foto 4:3 y precio en etiqueta amarilla.
- **Fresca**:
  - Bloque del color de marca con el logo, el nombre y la portada 16:9 dentro.
  - Categorías en bloques de colores pastel.
  - Tarjetas con miniatura cuadrada.
- **Mosaico**:
  - Portada en 39:17.
  - Logo y nombre debajo.
  - Por categoría: bloque de color con el nombre y "N platos". El primer plato va en una pieza ancha (foto 4:3 + texto) y el resto en piezas 4:3 en 2 columnas.
- **Feed**:
  - Barra fija con logo y nombre; a su derecha van los selectores (§5.4).
  - "Historias", una por categoría, con la foto del primer plato recortada en círculo. Es una foto de plato, no el logo, así que el círculo es válido. Si la categoría no tiene fotos, se usa el color de marca con la inicial. Tocar una historia lleva a esa categoría.
  - Tarjeta de portada 16:9 con ciudad y país.
  - Cada plato como publicación: foto 4:3 entera, indicador "1/N" si tiene varias fotos, y las acciones "Ver en 3D" y "Ver detalle".
- **Cristal**:
  - La portada difuminada (o el degradado de marca) llena el fondo.
  - Paneles de vidrio (`backdrop-filter`) con portada 16:9, ficha con el logo, pestañas y tarjetas.
  - Si el navegador no soporta `backdrop-filter`, se usa un panel translúcido sólido que mantenga el contraste AA.
- **Mercado**:
  - Toldo a rayas en el color de marca.
  - Letrero con portada 16:9, logo y nombre.
  - Cuadrícula de 2 columnas con foto 4:3 y etiqueta de precio escrita a mano.
- **Lateral**:
  - Portada en 39:17.
  - Logo encima de la portada.
  - Nombre y ciudad.
  - Barra lateral fija de categorías con el **ícono elegido por el owner**. La categoría activa se resalta al hacer scroll y tocar una lleva a ella.
  - Lista con miniatura cuadrada.
- **Platos sin foto (decisión del usuario)**:
  - **Clásica, Fresca, Cristal y Lateral**: la miniatura no se muestra y el texto ocupa el ancho, como hoy en Clásica.
  - **Galería y Mosaico**: los platos sin foto salen del ritmo de fotos y van al final de su categoría, en una lista sencilla (nombre, descripción y precio) en el estilo de la plantilla.
  - **Feed, Mercado, Impacto y Retro**: en lugar de la foto, un bloque del mismo tamaño (4:3) con el degradado del color de marca y la inicial del plato, para que el diseño no se mueva.
  - Las historias de Feed usan la foto del primer plato **con foto** de la categoría. Si ninguno tiene, se usa el color de marca con la inicial de la categoría.
  - La ficha de un plato sin foto (y sin modelo 3D) empieza directamente en el texto, como hoy.
- **Frases fijas de las plantillas** (decisión mía: quedan como en el boceto, como texto de interfaz traducible):
  - Retro: "Sabor de siempre" + ciudad
  - Fresca: "¿Qué se te antoja hoy?"
  - Mercado: "hecho en casa, todos los días"
  - Impacto: "RECOMENDADO"
  - Galería: "Verlo en tu mesa"
  - Feed: "Ver en 3D", "Ver detalle"
  - Mosaico: "N platos"
- **Ubicación**: "Ciudad, País" con los datos del restaurante. Si falta alguno, se muestra solo el que haya; si faltan los dos, no se muestra nada.

### 5.3 Ficha del plato

- Se mantiene **el comportamiento actual** de `DishSheet`:
  - galería de fotos (hasta 5, deslizable, 4:3, mostrada entera)
  - visor 3D y botón de AR
  - opciones con su precio extra
  - precio en la moneda elegida, con la línea "≈"
  - enlace directo, cierre, foco y bloqueo de scroll
- Cada plantilla la **tematiza** como en el boceto (fondo, texto, acento, tipografía del título, radios, estilo del botón 3D).
  - Ejemplos: Cristal, vidrio oscuro con botón blanco; Retro, botón amarillo con borde y sombra sólida.
- Abrir la ficha registra un `dish_view` (§4.3).

### 5.4 Selectores de idioma y moneda, y splash

**Decisión del usuario**: siempre arriba a la derecha, compactos, sin textos largos.
- **Dónde**: en todas las plantillas, en la esquina superior derecha de la primera pantalla, encima de la portada o del encabezado.
  - Se quitan los selectores del boceto que estaban en otro lugar: la píldora "C$ · US$" de Feed y la línea de datos de Lateral.
  - En Feed se ubican a la derecha de su barra fija.
- **Idioma**:
  - Un botón con la **bandera** del idioma actual.
  - Al tocarlo se abre un menú con **solo banderas**: Nicaragua (español), Estados Unidos (inglés), China (chino) y Rusia (ruso).
  - Al elegir una, el menú cambia de idioma.
  - Las banderas son SVG, no emoji (reglas frontend §7).
  - Cada opción tiene nombre accesible ("Español", "English", "中文", "Русский").
- **Moneda**:
  - El mismo patrón: un botón compacto con la moneda actual ("C$") que abre un menú con las opciones ("C$", "US$"). Al elegir, cambian los precios.
  - **Decisión mía**: la moneda usa símbolo y no bandera, para no confundirla con las banderas del idioma que están al lado.
  - Solo aparece si el restaurante acepta más de una moneda.
- **Comportamiento común**:
  - Los dos botones van juntos, con el mismo tamaño (al menos 44 px de área táctil).
  - Se mantienen legibles sobre cualquier portada: fondo translúcido claro u oscuro según la plantilla.
  - El menú abierto se cierra al elegir, al tocar fuera o con Escape, y funciona con teclado.
  - Sin JavaScript, las opciones de idioma siguen siendo enlaces `?lang=` que funcionan.
- El splash actual (logo + nombre) se mantiene en todas, con el fondo y la tipografía de la plantilla activa.

### 5.5 Idiomas

- **i18next en el servidor de Astro** (sin `react-i18next`, porque no hay React). Recursos en `apps/web/src/locales/{es,en,zh,ru}.json`, con claves en inglés.
- **Resolución del idioma, en orden**:
  1. `?lang=xx` en la URL, que además guarda la elección.
  2. La elección guardada, en una cookie propia del menú (`fv_lang`), que no es de seguimiento.
  3. `Accept-Language` del navegador.
  4. Español.
- Fuera de `es`, `en`, `zh` y `ru`, se usa español.
- **Selector**: un botón de banderas arriba a la derecha (§5.4). Sus opciones son enlaces `?lang=…`.
- **SEO**:
  - El canónico es siempre la URL sin `?lang` (en español).
  - Las variantes `?lang` no se indexan como páginas aparte (canónico + `noindex` o equivalente).
  - Los metadatos, los datos estructurados y la tarjeta para compartir (OG) siguen en español.
- **Caché**:
  - Hoy la página se sirve con `public, s-maxage=60, stale-while-revalidate=300`.
  - Con idioma por cookie o `Accept-Language`, la caché compartida **no debe servir un idioma a quien pidió otro**.
  - El constructor elige entre `Vary` correcto y caché privada para respuestas que no sean en español. Requisito: nunca mezclar idiomas.
- **`<html lang>`** según el idioma resuelto.
- **Formatos**: los números y precios siguen el formato actual. No se traduce "C$" ni "US$".
- **Glifos**: solo la interfaz cambia de idioma. Para ruso y chino, cada plantilla define una pila de respaldo, porque no todas sus tipografías tienen cirílico o chino.
  - Cirílico: una tipografía con cirílico y estilo parecido; si no hay, la sans del sistema.
  - Chino: `"PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif`.
  - No se descargan fuentes chinas.
- **Inventario de textos**: todos los textos fijos de `apps/web` visibles para el comensal pasan a los archivos de traducción, escritos de forma natural:
  - splash, pestañas y etiquetas accesibles
  - ficha y botones
  - estados vacío, no encontrado y no disponible
  - frases de las plantillas
  - selector de idioma

## 6. Panel del owner (`apps/admin`)

- **Restaurante → tarjeta "Diseño del menú"**, idéntica al boceto `selector-owner.html`.
  - `radiogroup` accesible con teclado.
  - Miniaturas y vista previa con los datos reales del owner: su menú, logo, portada y color.
  - La vista previa es interactiva: abre la ficha de los platos.
  - Desde una miniatura no se navega.
  - "Guardar diseño" se activa solo con un cambio; al guardar aparece un aviso de éxito y, si falla, un error junto a la tarjeta.
  - "Ver mi menú" abre el menú público en otra pestaña.
  - En teléfono: 2 columnas, y la vista previa se abre a pantalla completa al tocar una plantilla.
- **Las miniaturas y la vista previa deben verse igual que el menú real.** El constructor decide cómo lograrlo sin duplicar las 10 plantillas en dos apps; por ejemplo, la vista previa como `iframe` del menú real con un parámetro de plantilla solo de vista previa, o las plantillas en un paquete compartido. Requisito: una sola fuente de verdad visual.
- **Menú vacío o inactivo (decisión mía)**:
  - Si el owner todavía no tiene platos visibles, las miniaturas y la vista previa usan **platos de ejemplo**, con su logo, su portada y su color, y el aviso "Vista con platos de ejemplo".
  - La vista previa funciona aunque el restaurante esté inactivo, porque es solo para el owner. No pasa por las reglas de "activo" y "visible" del menú público, pero sí exige estar autenticado como owner de ese restaurante.
  - Abrir platos en la vista previa **no** registra `dish_view`.
- **Formulario de categoría**: selector del ícono, entre los íconos de `CATEGORY_ICONS` más "sin ícono".
- El color de marca, el logo y el Wi-Fi se siguen editando donde están hoy (QR, Restaurante). Solo cambia dónde se guardan.

## 7. Consola (`apps/console`)

- Crear y editar restaurante siguen funcionando igual para root; los campos de moneda, tasa, AR y activo ahora van a la config.
- No hay cambios visuales.

## 8. Calidad, pruebas y revisión (al final)

- **Lo primero es igualar el boceto.** Antes de dar una plantilla por terminada, se compara con `plantillas.html` en 375 px y 390 px, con y sin portada o logo, y con y sin varias monedas.
- **Accesibilidad**:
  - Contraste AA del texto sobre cualquier color de marca. Ya existe `getBrandInk` para elegir el texto sobre el color de marca.
  - Objetivos táctiles de al menos 44 px.
  - Foco visible.
  - `prefers-reduced-motion`.
  - Etiquetas accesibles en íconos y botones.
- **Rendimiento**: sin CLS por imágenes ni fuentes, solo las fuentes de la plantilla activa y sin JavaScript nuevo pesado.
- **Pruebas**, solo de lo construido (memoria: alcance de revisión por vista):
  - Backend:
    - creación de la config junto al restaurante
    - `updateMyMenuTemplate`
    - validación de `icon`
    - registro de `dish_view` (validación y throttling)
    - plato destacado (con datos, empate y sin datos)
    - exclusión de los platos no disponibles
  - Frontend:
    - resolución del idioma
    - helpers de cada plantilla (ritmo de Galería, piezas de Mosaico, historias de Feed)
    - selector del owner
- **Revisión de código** al final, con `code-reviewer`.

## 9. Lo que queda al constructor

- La forma exacta de los presets de imagen nuevos.
- Cómo compartir las plantillas entre `apps/web` y la vista previa del admin, siempre con una sola fuente de verdad.
- El endpoint de mismo origen para `dish_view`.
- La estrategia de caché por idioma.
- La lista final de `CATEGORY_ICONS` según lo que tenga la librería de íconos.
