# Menú público (vista del cliente) — diseño

Fecha: 2026-10-31 · Repos: `web-fe` (nueva app `apps/web`) + un cambio pequeño en `web-be` · Estado: para aprobación

## 1. Intención

Es la vista más importante del producto: el cliente escanea el QR de la mesa y ve el menú del restaurante en su teléfono, con los platos en 3D y en su mesa con AR. Tiene que sentirse rápida, clara y hermosa con datos móviles y un teléfono de gama media. La experiencia de usuario manda.

## 2. Decisiones del usuario

- **Dirección visual A · Carta.** Es elegante y editorial: fondo crema, títulos con serifa (Fraunces), texto en Inter y el color de marca del restaurante como acento.
  - Referencia: `web-fe/docs/design/menu-bocetos/a-carta.html`.
  - Pantallas: 0 Splash, 1 Menú, 2 Plato (hoja desde abajo con visor 3D), 3 AR nativo.
- **Splash.** Flujo: escanear el QR → splash → menú cuando los datos están listos.
  - El splash muestra el **logo centrado y debajo el nombre del restaurante**.
- **Pruebas y revisión:** solo de lo que se construye para el menú, no de todo el proyecto. La revisión amplia se hace solo si es necesaria.

## 3. Alcance

**Incluye**
- La app `apps/web` en Astro 7 SSR, puerto 4321, que es el valor por defecto de `FLAVORVIEW_WEB_URL` y codifica el QR.
- La ruta `/menu/[slug]`, que lee el menú con la query pública `publicMenu(slug)`.
- Splash, portada, pestañas de categorías, lista de platos, hoja del plato con visor 3D y botón "Ver en mi mesa", selector C$/US$, y estados de "no disponible" y "no encontrado".

**No incluye**
- Pedidos, carrito o pagos: el menú es para ver.
- Cuentas de clientes.
- Varios idiomas.

## 4. Experiencia, pantalla por pantalla

### 0 · Splash
- Fondo crema de la carta.
- Logo del restaurante centrado, unos 104 px, con esquinas redondeadas.
  - Si no hay logo: un cuadrado del color de marca con la inicial del nombre.
- Nombre debajo, en Fraunces.
- Una línea fina en el color de marca que indica carga.
- **Cuándo se va (decisión mía):**
  - El HTML llega del servidor con los datos ya puestos.
  - El splash se desvanece (250 ms) cuando el logo y la portada terminaron de cargar o fallaron.
  - Se muestra **mínimo 600 ms**, para que se vea la marca sin parpadeo, y **máximo 2.5 s**, para no hacer esperar con una conexión lenta.
  - Sin JavaScript, el menú se ve directo, sin splash.
- Respeta `prefers-reduced-motion`.
- Al volver con "atrás" o al cambiar de categoría no vuelve a aparecer: solo sale en la primera carga de la sesión.

### 1 · Menú
- Portada con foto (`coverImageUrl`; sin foto, un fondo suave del color de marca).
- Logo superpuesto, nombre y ciudad.
- **Selector C$/US$ encima de la portada, arriba a la derecha** (decisión del usuario). Solo aparece cuando el restaurante acepta las dos monedas. Es un control **pequeño** (≈24 px de alto, texto de 11.5 px; decisión del usuario), translúcido claro y legible sobre cualquier foto. Su área táctil invisible se amplía a 44 px y respeta el área segura del notch.
- **Sin chip "Platos en 3D"** (decisión del usuario). Cada plato con modelo ya lleva su marca **3D**.
- Pestañas de categorías fijas al bajar, que siguen el scroll y llevan a su sección al tocarlas.
- Secciones con su nombre y descripción. Cada plato muestra:
  - nombre;
  - marca **3D**;
  - descripción en 2 líneas;
  - precio;
  - foto cuadrada a la derecha (si no tiene foto, sin hueco vacío).
- Platos agotados apagados con "Agotado por hoy".
- Categorías sin platos visibles: ocultas.

### 2 · Plato (hoja desde abajo)
- Se abre con enlace propio (`?plato=<slug>`), así que se puede compartir, y se cierra con "atrás", con la X o deslizando hacia abajo.
- Visor `<model-viewer>`:
  - se gira con el dedo;
  - se carga solo al abrir un plato con modelo;
  - mientras tanto se ve la foto.
- Sin modelo: foto grande. Sin foto ni modelo: solo el texto.
- Nombre, descripción, precio en la moneda elegida y el equivalente aproximado en la otra.
- **"Ver en mi mesa"** (decisión del usuario):
  - **Ubicación:** un botón **pequeño** con el ícono de ojo (`eye`), **encima de la imagen del plato**, abajo a la derecha, en el color de marca. No hay botón grande debajo del precio.
  - **Acción:** abre el AR nativo (Scene Viewer en Android, Quick Look en iPhone con el `.usdz`).
  - **Cuándo aparece:** solo si el teléfono soporta AR y el plato tiene modelo.
- **Hoja sin barra de scroll visible** (decisión del usuario):
  - El contenido sigue desplazándose con el dedo.
  - El scroll de la hoja no arrastra el menú de fondo (`overscroll-behavior: contain` y el `body` bloqueado mientras está abierta).
- Opciones del plato:
  - "Elige 1" u "Opcional", según mínimo y máximo;
  - ítems con "+ C$ 40".
  - Son solo informativas.

### 3 · AR
Lo maneja el sistema del teléfono, a tamaño real.

### Estados
- **Slug inexistente:** 404 con "No encontramos este menú".
- **Restaurante inactivo:** "Este menú no está disponible por ahora", con la marca del restaurante si se conoce.
- **API caída:** "No pudimos cargar el menú" y "Reintentar".

## 5. Moneda

- **Por defecto:** la moneda principal del restaurante.
- **Recordar la elección (decisión mía):** se guarda en el teléfono (`localStorage`) por restaurante.
- **Conversión:** con `exchangeRate`, que son unidades de la moneda principal por cada unidad de la secundaria.
- **Formato:** `C$ 480` / `US$ 13.11`, con números tabulares.

## 6. Rendimiento y calidad (decisiones mías)

- **Servidor (SSR):** la respuesta incluye todo el menú, sin consultas adicionales desde el navegador.
- **Caché:** corta en el servidor (`Cache-Control: public, s-maxage=60, stale-while-revalidate=300`). Un cambio del owner se ve en a lo sumo 1 minuto.
- **Imágenes:** con `loading="lazy"` salvo la portada, con medidas declaradas para que no salten.
- **JavaScript:** mínimo (pestañas, hoja, moneda, splash). `<model-viewer>` se carga solo al abrir un plato con 3D.
- **Metas:** LCP < 2.5 s en 4G con un teléfono de gama media, CLS < 0.1, accesibilidad con contraste AA, foco visible y objetivos de 44 px.
- **Color de marca:** si no cumple contraste con texto blanco, los botones usan texto oscuro.
- **SEO y redes:** título, descripción e imagen OG con el nombre, la ciudad y la portada del restaurante.

## 7. Cambio en la API

- `PublicMenu.brandColor: String`, que puede ser nulo (hoy no se expone).
- Se confirma que el menú público ya oculta los modelos cuando el restaurante no tiene AR activo y que excluye categorías inactivas y platos borrados.

## 8. Pruebas (solo del menú)

- **Unitarias:** helpers de moneda y formato, regla del splash (mínimo y máximo), qué secciones y platos se muestran, y si se muestra el botón AR.
- **E2E (Playwright, en móvil):**
  - QR → splash con logo y nombre → menú;
  - pestañas;
  - abrir un plato por enlace;
  - cambio de moneda que se recuerda;
  - plato agotado;
  - 404;
  - restaurante inactivo;
  - API caída;
  - sin JavaScript.
- **Revisión:** solo de los archivos del menú (`apps/web` y el cambio de `PublicMenu`).
