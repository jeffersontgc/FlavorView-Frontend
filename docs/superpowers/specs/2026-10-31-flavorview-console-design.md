# FlavorView · Consola del súper administrador (root)

Fecha: 2026-10-31 · Estado: borrador para aprobación (revisado por un
segundo lector; sus preguntas están respondidas en 6.1, 6.5, 6.5.1 y 6.6)

## 1. Intención

FlavorView es un SaaS de menús digitales por QR con platos en 3D/WebAR para
restaurantes (moneda principal + tasa de cambio, owner por restaurante, root
que administra la plataforma). La API (`web-be`, NestJS + GraphQL + TypeORM +
Postgres) ya tiene autenticación JWT, restaurantes, owners, categorías, platos
y el menú público.

Este trabajo crea el **frontend** como monorepo y, dentro de él, la primera app:
la **consola del root**. El objetivo es que el root pueda operar la plataforma
de punta a punta (ver el estado general, gestionar restaurantes y sus owners,
revisar categorías) con **la funcionalidad de crear, editar y eliminar al 100%**
y las **rutas protegidas al 100%**.

La UI de la consola no es prioridad: la usa solo el root y él mismo la
ajustará. La dirección visual elegida ("A · Cálido": naranja `#C2410C`, sidebar
claro, Plus Jakarta Sans) aplica **solo a la consola**; no es la paleta oficial
de FlavorView.

## 2. Objetivos

1. Monorepo de frontend `web-fe` con Turborepo + **yarn workspaces**, listo para
   las tres apps (`console`, `admin`, `web`), aunque en este trabajo solo se
   construye `console`.
2. Consola con estos módulos, todos funcionando contra la API real:
   - **Inicio (dashboard):** restaurantes activos e inactivos, total de platos,
     últimos restaurantes creados.
   - **Restaurantes:** listado (paginado, búsqueda por nombre, filtro por
     estado), crear (con su owner), editar, activar/desactivar, eliminar, y
     **página de detalle** (datos, owner, conteos de categorías y platos).
   - **Usuarios:** listado de owners, dar de baja y reactivar.
   - **Categorías:** listado de solo lectura de las categorías de todos los
     restaurantes, filtrable por restaurante.
3. Protección de rutas sin huecos: ninguna página de la consola se renderiza
   sin una sesión de root válida, verificada contra la API en cada petición.
4. Componentes reutilizables estándar (`Button`, `Input`, `Select`,
   `DateInput`, y los que la consola necesite) en un paquete compartido,
   importados donde se usen; nunca un input o botón escrito desde cero en una
   página.
5. Queries nuevas en la API, solo para root, que la consola necesita.

## 3. No objetivos

- Las apps `admin` (panel del owner) y `web` (menú público con WebAR): solo se
  crea su lugar en el monorepo si hace falta para que la estructura compile;
  no se construyen.
- La funcionalidad de QR (diseño ya acordado aparte).
- Pulido visual de la consola más allá de que sea clara, accesible y
  consistente.
- Edición de datos de owners (nombre, correo) o reseteo de contraseña.
- Crear/editar categorías desde la consola (es tarea del owner).
- Internacionalización: la consola va en español.

## 4. Anti-objetivos (aunque "funcione", sería un fracaso)

- Que una URL escrita a mano muestre cualquier dato de la consola sin sesión
  de root, aunque sea por un instante o en el HTML inicial.
- Que el rol se decida con algo que el navegador pueda editar (cookie propia,
  `localStorage`, token decodificado en el cliente).
- Que los tokens de sesión sean legibles por JavaScript del navegador.
- Que una acción destructiva (eliminar, desactivar, dar de baja) se ejecute sin
  confirmación.
- Que un error de la API se trague en silencio: el root siempre ve qué falló.
- Inputs, selects o botones duplicados por página en vez de reutilizar los
  componentes compartidos.

## 5. Restricciones

- **Dos repositorios:** `web-be` (API, ya existe) y `web-fe` (frontend). El
  frontend nunca importa código del backend; se comunican solo por GraphQL.
- **Stack del frontend (decidido por el usuario):** Turborepo con yarn
  workspaces (yarn 1.x, como el resto del proyecto), Astro, Tailwind CSS,
  Zod + TypeScript estricto. Para WebAR (app `web`, fuera de alcance) se usará
  `<model-viewer>`.
- **Referencia de estructura:** el frontend de trainme
  (`C:\Users\jeffersondev\Documents\trainme\frontend`): `apps/*`,
  `packages/*`, tipos de GraphQL generados con codegen a partir del SDL del
  backend.
- **GraphQL como en trainme (decisión del usuario):** cada operación
  (query o mutation) vive en un archivo `.graphql` dentro de
  `graphql/queries/` o `graphql/mutations/`. El **tipado viene del backend**:
  codegen lee `web-be/src/schema.graphql` (el backend lo regenera al arrancar
  en desarrollo) y las operaciones, y genera los tipos y documentos tipados en
  `graphql/generated/`. En el cliente no se escribe a mano ningún tipo de
  respuesta, variable o entidad de la API. Zod se usa solo para validar
  formularios y lo que llega en runtime.
- **Reglas del usuario** (`~/.claude/rules/frontend.md` y `nestjs.md`) aplican:
  funciones flecha, nombres en inglés, nada de `any`, sin colores
  hardcodeados (tokens), estados de carga/error/vacío, accesibilidad, un
  componente por archivo, etc. En el backend: queries con DTOs validados,
  `@Roles`, paginación obligatoria en listados, sin N+1, tests.
- **Ambiente local:** API en `http://localhost:3000/graphql`, Postgres local
  vía pgAdmin (sin Docker). La API ya tiene CORS por lista (`CORS_ORIGINS`),
  cookies httpOnly `access_token` / `refresh_token`, rate limit global y de
  login, y CSRF de Apollo (exige `content-type: application/json`).

## 6. Decisiones de cómo se construye

### 6.1 Monorepo `web-fe` (decisión del usuario, con un ajuste mío)

```
web-fe/
├── apps/
│   └── console/            Astro (SSR) · consola del root
│       └── graphql/
│           ├── queries/    una operación por archivo .graphql
│           ├── mutations/  una operación por archivo .graphql
│           └── generated/  tipos y documentos tipados (codegen, no se editan)
│   (admin/ y web/ se agregan después, con su propia carpeta graphql/)
├── packages/
│   ├── ui/                 componentes Astro reutilizables (Button, Input…)
│   ├── utils/              api-client (ejecuta documentos tipados), schemas
│   │                       Zod, helpers (moneda, fechas), constantes
│   ├── tailwind-config/    preset de Tailwind (tokens por app)
│   └── typescript-config/  tsconfig base
├── codegen.ts              lee ../web-be/src/schema.graphql + apps/*/graphql/**/*.graphql
├── turbo.json
└── package.json            "workspaces": ["apps/*", "packages/*"]
```

Cada app tiene su carpeta `graphql/` (como `apps/admin/graphql/` en trainme),
porque cada app pide operaciones distintas; `codegen` es una tarea de
Turborepo (`yarn codegen`) que regenera `generated/` de cada app. El
`api-client` de `packages/utils` recibe un documento tipado y devuelve el tipo
generado, así que las páginas nunca declaran tipos de la API.

**Ajuste mío sobre la estructura que pasó el usuario:** su lista ponía
`components/` y `utils/` dentro de `apps/`. En un monorepo `apps/*` son solo
aplicaciones; lo compartido va en `packages/` para que las tres apps lo
importen. Por eso los componentes van en `packages/ui` y lo de `utils/`
(api-client, types, schemas, helpers, constantes) en `packages/utils`, con los
mismos archivos que él listó. El `web-fe` actual (Astro vacío en la raíz) se
reorganiza; no tiene código propio que conservar.

### 6.2 Arquitectura de la consola: SSR + BFF (decisión mía)

- Astro en modo **servidor** (`output: 'server'`) con el adaptador
  `@astrojs/node`. Todas las páginas se renderizan en el servidor de la
  consola.
- El navegador **nunca** llama a la API directamente. El servidor de la
  consola es el único que habla con `web-be` (patrón BFF):
  - **Login:** el formulario envía a una Astro Action; el servidor llama a
    `signIn`, toma `access_token` y `refresh_token` de la respuesta de la API y
    los guarda como **cookies propias de la consola** (httpOnly, `SameSite=Strict`,
    `Secure` en producción, `path=/`), con la misma expiración que manda la API.
  - **Lecturas:** las páginas consultan la API desde el servidor, reenviando el
    access token como `Authorization: Bearer`.
  - **Escrituras** (crear, editar, eliminar, activar, dar de baja): Astro
    Actions con validación Zod, ejecutadas en el servidor.
- Por esto la consola no necesita estar en `CORS_ORIGINS` (es tráfico servidor
  a servidor), y las cookies del dominio de la API no se usan en la consola.
- Interactividad del navegador mínima y sin framework: formularios HTML que
  envían a las Actions, y `<script>` pequeños de Astro para el dropdown del
  header, el modal de confirmación y el estado "guardando…" de los botones. No
  se agrega React/Preact salvo que una pantalla lo requiera de verdad.

### 6.3 Protección de rutas (pedido del usuario: "al 100%"; mecanismo mío)

Middleware de Astro (`src/middleware.ts`), **cerrado por defecto**:

1. Rutas públicas: solo `/login` (y los assets estáticos). Todo lo demás está
   protegido, incluidas las rutas que se agreguen en el futuro.
2. En cada petición a una ruta protegida, el middleware llama a la query `me`
   de la API con el access token de la cookie.
   - **Sin token, o `me` responde no autenticado:** intenta una sola vez
     `refreshSession` con el refresh token. Si funciona, guarda las cookies
     nuevas y continúa; si no, borra las cookies y redirige a
     `/login?next=<ruta>` (solo rutas internas en `next`, para evitar
     redirecciones abiertas).
   - **`me` responde un usuario que no es root:** cierra esa sesión
     (`signOut`), borra las cookies y redirige a `/login` con el mensaje "Esta
     cuenta no tiene acceso a la consola".
   - **Root válido:** guarda el usuario en `Astro.locals` y continúa.
3. El rol **siempre** sale de `me`, que la API lee de la base en cada petición.
   Nunca de una cookie propia ni de decodificar el JWT.
4. `/login` con una sesión de root válida redirige al inicio.
5. Las Astro Actions repiten la verificación (no confían en que la página se
   haya cargado protegida) y la API vuelve a exigir el rol root en cada
   operación: tres barreras independientes.
6. Respuestas protegidas con `Cache-Control: no-store` para que el navegador o
   un proxy no guarden páginas de la consola.
7. CSRF: Actions y formularios con la verificación de origen de Astro
   (`security.checkOrigin`) activa, más `SameSite=Strict` en las cookies.

### 6.4 Rutas de la consola

| Ruta | Contenido |
|---|---|
| `/login` | Formulario de acceso |
| `/` | Dashboard: tarjetas de activos / inactivos / total de platos, lista de los últimos restaurantes creados |
| `/restaurants` | Listado paginado, búsqueda por nombre, filtro por estado; acciones por fila |
| `/restaurants/new` | Formulario: datos del restaurante + owner (obligatorio) |
| `/restaurants/[uuid]` | Detalle: datos, owner, conteos (categorías, activas; platos, disponibles), acciones |
| `/restaurants/[uuid]/edit` | Formulario de edición |
| `/users` | Listado de owners con su restaurante y estado; dar de baja / reactivar |
| `/categories` | Listado de solo lectura, filtro por restaurante |

Layout común: sidebar (Inicio, Restaurantes, Usuarios, Categorías) y header
con el nombre del root y un dropdown con "Cerrar sesión" (llama a `signOut` y
borra las cookies).

### 6.5 Definición de "activo" e "inactivo"

Un restaurante tiene dos estados en la base: `is_active` (interruptor manual
del root) y `status` (pasa a `inactive` cuando su owner está dado de baja). Su
menú público se muestra solo si los dos están activos.

- **Activo** = `isActive = true` y `status = active` (su menú se ve).
- **Inactivo** = cualquier otro caso que no esté eliminado.
- En listados y detalle se muestran los dos campos por separado, para que el
  root sepa la causa.
- "Activar/desactivar" en la consola cambia `isActive` (`updateRestaurant`).
  El `status` solo cambia al dar de baja o reactivar al owner.
- **Desactivar un restaurante bloquea su menú público y también el panel de
  su owner** (decisión del usuario; es lo que la API ya hace: no puede iniciar
  sesión y sus sesiones abiertas dejan de funcionar). El modal de confirmación
  lo advierte: "El menú dejará de mostrarse y el owner no podrá entrar a su
  panel hasta que lo reactives".

### 6.5.1 Eliminar un restaurante (decisión del usuario)

`removeRestaurant` elimina (borrado lógico) **el restaurante y su owner en la
misma transacción**. Con eso el correo del owner queda libre para otro
restaurante, el owner desaparece del listado de Usuarios y sus sesiones dejan
de funcionar. Es un cambio en `RestaurantService.remove` de la API (hoy solo
borra el restaurante), con su test. El modal de confirmación nombra el
restaurante y el correo del owner que se eliminarán.

Todos los listados y conteos excluyen lo eliminado: restaurantes eliminados,
owners eliminados, y categorías y platos de restaurantes eliminados (no solo
los que están eliminados por sí mismos).

### 6.6 Cambios en la API (`web-be`), todos con `@Roles(Role.ROOT)`

Existentes que se reutilizan: `signIn`, `refreshSession`, `signOut`, `me`,
`restaurant(uuid)`, `createRestaurant`, `updateRestaurant`,
`removeRestaurant`, `deactivateOwner`, `activateOwner`.

Nuevas:

| Operación | Devuelve |
|---|---|
| `restaurants(filter?: { search?, state? }, pagination?)` | Página de restaurantes (no eliminados) con su owner; `state` = activo / inactivo según 6.5; búsqueda por nombre sin distinguir mayúsculas; orden: más recientes primero |
| `restaurantSummary(uuid)` | Conteos del restaurante: categorías (total, activas), platos (total, disponibles) |
| `owners(filter?: { search?, isActive? }, pagination?)` | Página de usuarios con rol owner (no eliminados) y su restaurante; búsqueda por nombre o correo |
| `categories(filter?: { restaurantUuid? }, pagination?)` | Página de categorías no eliminadas, de restaurantes no eliminados, con su restaurante y cantidad de platos no eliminados |
| `dashboardStats` | `activeRestaurants`, `inactiveRestaurants`, `totalDishes` (no eliminados, de categorías y restaurantes no eliminados), `latestRestaurants` (5 más recientes) |

Cambios en operaciones existentes:

- `removeRestaurant`: elimina también al owner en la misma transacción (6.5.1).
- **Bug a corregir (mi decisión):** `UpdateRestaurantInput.isActive` y
  `UpdateCategoryInput.isActive` heredan el valor por defecto `true` de los
  inputs de creación (`PartialType` copia el `defaultValue`). Cualquier edición
  que no envíe el campo reactiva sin aviso un restaurante o una categoría
  desactivados. Se quita el `defaultValue` de los campos de GraphQL (el valor
  por defecto al crear lo sigue poniendo el servicio o la base), con tests de
  regresión que fallen sin el arreglo.

Requisitos: paginación con `PaginationInput` / `PageInfo` existentes, conteos
con `COUNT` en SQL (nada de cargar todo para contar), sin N+1, DTOs con
`class-validator`, tests unitarios y verificación en vivo como en el resto de
la API. La búsqueda escapa los comodines de `LIKE` (`sanitizeSearchTerm` ya
existe en `utils/pagination.ts`).

### 6.7 Componentes compartidos (`packages/ui`)

Mínimo: `Button` (primario, secundario, peligro; estado cargando y
deshabilitado), `Input`, `Select`, `DateInput`, `Textarea`, `Checkbox`/`Switch`,
`FormField` (label visible + ayuda + error debajo), `Modal` de confirmación,
`Table` con estado vacío, `Pagination`, `Badge` de estado, `Alert`/aviso de
error, `Card`. Todos con `cursor-pointer` en lo clicable, foco visible, alto
mínimo de 44 px, y colores por tokens de tema (la consola define los suyos).

### 6.8 Comportamiento de formularios y errores

- Validación con Zod en la Action (mismas reglas que la API: largos, URLs
  `https`, monedas, contraseña de 12+ caracteres con mayúscula, minúscula y
  número). Los errores van debajo de cada campo y el foco se pone en el
  primero inválido.
- Errores de la API (409 slug/correo ocupado, 400 regla de monedas, etc.) se
  muestran con su mensaje junto al campo correspondiente cuando se puede
  mapear, o en un aviso arriba del formulario.
- Si el formulario falla, no se pierde lo escrito (salvo la contraseña).
- Tras crear: redirige al detalle del restaurante creado. Tras editar: al
  detalle. Tras eliminar: al listado. Siempre con un aviso de éxito.
- Toda acción destructiva pide confirmación en un modal que nombra el
  restaurante o el owner afectado.
- Toda página tiene estado de carga (SSR), error (con opción de reintentar) y
  vacío.

## 7. Calidad

- Backend: tests unitarios de cada query nueva (incluido que un owner recibe
  403) y prueba en vivo contra Postgres.
- Frontend: tests del middleware (sin sesión, sesión vencida con refresh
  válido, refresh inválido, owner, root, `next` externo rechazado) y de los
  schemas Zod; verificación manual en navegador de cada flujo (crear, editar,
  activar/desactivar, eliminar, dar de baja/reactivar owner, navegación
  directa por URL sin sesión y con sesión de owner).
- `typecheck`, `lint` y `build` de Turborepo pasan en todo el monorepo.

## 8. Lo que queda a criterio de quien construye

- Versiones exactas de dependencias (Astro 7, `@astrojs/node`, Turborepo 2,
  Tailwind, Zod) y la librería del cliente GraphQL (`fetch` con
  `TypedDocumentNode` o similar).
- Puerto de la consola en desarrollo y nombres internos de paquetes
  (`@flavorview/ui`, `@flavorview/utils`, …).
- Diseño fino de cada pantalla dentro de la dirección "A · Cálido".
- Tamaños de página por defecto y cantidad exacta de "últimos restaurantes"
  (5 propuesto).
- Herramienta de tests del frontend (Vitest propuesto, como en `web-be`).
