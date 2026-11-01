# Desplegar el frontend de FlavorView en Vercel

Esta guía publica las tres apps de `web-fe` en Vercel con el plan gratis (Hobby):

| App | Carpeta | URL |
|---|---|---|
| Menú público | `apps/web` | `https://<menu>.vercel.app` |
| Panel del dueño | `apps/admin` | `https://<admin>.vercel.app` |
| Consola root | `apps/console` | `https://<console>.vercel.app` |

**El API (`web-be`) no se cubre aquí.** Las tres apps necesitan un API accesible por una URL pública HTTPS, que en esta guía es `<api>`. Para desplegarlo gratis (Render + Supabase), sigue `web-be/docs/deploy/render-supabase.md`. Con esa guía, `<api>` es `https://<servicio>.onrender.com`. El navegador nunca llama al API, porque las apps son BFF y lo llama su código de servidor en Vercel. La única excepción son los modelos 3D, que el navegador carga directamente desde `FLAVORVIEW_FILES_URL`.

> Todo lo que va entre `<...>` es un marcador que tienes que cambiar por tu valor. Nunca pegues secretos reales en este documento ni en Git.

---

## 1. Cómo compila en Vercel

- Cada app tiene su `vercel.json` en su carpeta:

  ```json
  {
    "framework": "astro",
    "installCommand": "cd ../.. && yarn install --frozen-lockfile",
    "buildCommand": "cd ../.. && yarn turbo run build --filter=<app>",
    "regions": ["iad1"]
  }
  ```

- **Adaptador:**
  - En Vercel, que define `VERCEL=1` al compilar, Astro usa `@astrojs/vercel` y deja la salida en `apps/<app>/.vercel/output`.
  - En tu PC, sin esa variable, usa `@astrojs/node`. El desarrollo local y las pruebas e2e funcionan igual que antes.
- **Tipos de GraphQL:** los archivos generados (`apps/*/graphql/generated/graphql.ts`) están en Git y el build no ejecuta `codegen`, así que Vercel no necesita el repo del backend. Cada vez que cambies una query o el esquema, ejecuta `yarn codegen` en tu PC y haz commit de los archivos generados.

## 2. Crear los tres proyectos (repite los pasos por cada app)

1. Sube (push) a GitHub el commit con estos cambios.
2. En Vercel, entra a **Add New… → Project → Import** y elige el repo `FlavorView-Frontend`.
3. Configura el proyecto:

   | Campo | Menú | Admin | Consola |
   |---|---|---|---|
   | Project Name | `<menu>` | `<admin>` | `<console>` |
   | Root Directory (**Edit**) | `apps/web` | `apps/admin` | `apps/console` |
   | Framework Preset | Astro | Astro | Astro |

   - **Build Command / Install Command**: no los sobrescribas; se toman del `vercel.json`.
   - **Output Directory**: **sin override, vacío**. Si aparece `dist`, desactiva el override y bórralo.
4. En **Environment Variables**, agrega las de la tabla de la sección 3 (entorno *Production*).
5. Pulsa **Deploy**.
6. Revisa **Settings**:
   - **Node.js Version**: `22.x`.
   - *Include files outside of the Root Directory in the Build Step*: activado. Viene así por defecto y hace falta para el monorepo.
   - **Function Region**: `iad1`.

El nombre del proyecto define el dominio (`https://<menu>.vercel.app`). Elige los nombres **antes** de imprimir QRs.

## 3. Variables de entorno

| Variable | Menú | Admin | Consola |
|---|---|---|---|
| `FLAVORVIEW_API_URL` | `<api>/graphql` | `<api>/graphql` | `<api>/graphql` |
| `FLAVORVIEW_INTERNAL_SECRET` | `<mismo secreto que el API>` | `<mismo>` | `<mismo>` |
| `PUBLIC_ORIGIN` | `https://<menu>.vercel.app` | `https://<admin>.vercel.app` | `https://<console>.vercel.app` |
| `FLAVORVIEW_FILES_URL` | `<files>` | `<files>` | — |
| `FLAVORVIEW_WEB_URL` | — | `https://<menu>.vercel.app` | `https://<menu>.vercel.app` |

- **`PUBLIC_ORIGIN`**:
  - Ponlo solo en *Production*.
  - Se lee también al compilar, así que si lo cambias tienes que hacer **Redeploy**.
  - El admin y la consola rechazan con 403 las mutaciones que vienen de otro origen.
- **`FLAVORVIEW_INTERNAL_SECRET`**: debe ser igual al del API. También firma las URLs de imágenes del menú: sin él fallan las imágenes.
- **`FLAVORVIEW_FILES_URL`** (`<files>`): la base pública de los modelos 3D, igual a `S3_PUBLIC_BASE_URL` del API. Con Render + Supabase es `https://<ref>.supabase.co/storage/v1/object/public/models`. Con un API que guarda en disco (`STORAGE_DRIVER=local`) es `<api>/files`.
- **`FLAVORVIEW_WEB_URL`**: es la base que codifica el QR (`{FLAVORVIEW_WEB_URL}/menu/{slug}`). Decide el dominio definitivo antes de imprimir.

## 4. Problemas comunes

**`STATIC_BUILD_NO_OUT_DIR`: "No Output Directory named "dist" found"**
Vercel trató el proyecto como estático. Revisa en Settings estas tres cosas:
- Root Directory `apps/<app>`;
- Framework Preset **Astro**;
- Output Directory sin override.

Después haz push del commit con el adaptador de Vercel y **Redeploy** sin caché.

**"Workspaces can only be enabled in private projects"**
Es un aviso normal de Yarn 1 en monorepos y no afecta al build.

**Páginas con 500/502 y `fetch failed` en el log de Vercel**
El API no es accesible desde Internet, o `FLAVORVIEW_API_URL` no termina en `/graphql`.

**403 al guardar en el admin o la consola**
`PUBLIC_ORIGIN` no coincide con el dominio que usas. Corrígelo y haz Redeploy.

**Las imágenes del menú no se redimensionan (redirigen al original)**
Revisa `FLAVORVIEW_FILES_URL` y que la imagen sea accesible desde Internet.

**Subir una foto de escaneo da 413**
Vercel limita cada petición a 4,5 MB. Las fotos se codifican a 4 MB o menos, así que no debería pasar.

## 5. Límites del plan gratis

El plan **Hobby** de Vercel es solo para uso **no comercial**. Cuando cobres a restaurantes, pasa a Vercel Pro o a Netlify, que en su plan gratis sí permite uso comercial.
