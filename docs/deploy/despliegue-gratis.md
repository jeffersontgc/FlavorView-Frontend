# Despliegue gratis de FlavorView

Guía paso a paso para publicar FlavorView sin pagar hosting:

| Pieza | Dónde corre | URL |
|---|---|---|
| Menú público (`apps/web`) | Vercel (plan Hobby) | `https://<menu>.vercel.app` |
| Panel del dueño (`apps/admin`) | Vercel (plan Hobby) | `https://<admin>.vercel.app` |
| Consola root (`apps/console`) | Vercel (plan Hobby) | `https://<console>.vercel.app` |
| API NestJS (`web-be`) + Postgres 18 | Tu PC con Windows | `https://<maquina>.<tailnet>.ts.net` (Tailscale Funnel) |

Cómo se hablan:

- El navegador **nunca** llama al API. Las tres apps son BFF: su código de servidor (en Vercel) llama al API por Funnel.
- Única excepción: los modelos 3D (`/files/*.glb`, `/files/*.usdz`). Los carga el navegador (`<model-viewer>`, Quick Look de iOS) directo desde el API, y el redimensionador de imágenes del menú también los descarga. El API los sirve públicos con `Access-Control-Allow-Origin: *`.
- Postgres **nunca** se expone: solo escucha en tu PC. Funnel solo publica el puerto 3000 del API.

> En todos los ejemplos, lo que va entre `<...>` es un marcador: cámbialo por tu valor. Nunca pegues secretos reales en este documento ni en Git.

---

## 0. Antes de empezar

- Node 22 (la misma versión con la que ya desarrollas) y Yarn 1.
- El servicio `postgresql-x64-18` funcionando (pgAdmin).
- Una cuenta de GitHub con el repo de web-fe (`FlavorView-Frontend`) subido.
- Cuentas gratis en [Tailscale](https://tailscale.com) y [Vercel](https://vercel.com) (puedes entrar con GitHub).
- **Detén los servidores de desarrollo del API** (`yarn start:dev`) antes de arrancar el de producción: los dos usan el puerto 3000 y la carpeta `dist/`.

Genera ahora los secretos que vas a necesitar (cada comando imprime uno nuevo; guárdalos en tu gestor de contraseñas, no en archivos del repo):

```powershell
# FLAVORVIEW_INTERNAL_SECRET (el mismo valor en el API y en los tres proyectos de Vercel)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# KIRI_WEBHOOK_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# ACCESS_TOKEN_SECRET y REFRESH_TOKEN_SECRET (dos valores distintos)
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

---

## 1. Tailscale y Funnel

### 1.1 Instalar Tailscale en el PC

1. Descarga el instalador de Windows desde <https://tailscale.com/download/windows> e instálalo.
2. Abre Tailscale desde la bandeja del sistema y pulsa **Log in**. Entra con tu cuenta.
3. Comprueba en PowerShell:

   ```powershell
   tailscale status
   ```

   Debe aparecer tu PC con una IP `100.x.y.z`.

### 1.2 Activar HTTPS y Funnel en la consola de Tailscale

1. Ve a <https://login.tailscale.com/admin/dns>:
   - Comprueba que **MagicDNS** está activado.
   - En **HTTPS Certificates** pulsa **Enable HTTPS**.
   - Anota el **Tailnet name** (algo como `tail1234.ts.net`).
2. Ve a <https://login.tailscale.com/admin/acls/file> (Access controls) y asegúrate de que el archivo tiene el atributo `funnel`. Si no existe la sección `nodeAttrs`, añádela al nivel superior del JSON:

   ```json
   "nodeAttrs": [
     {
       "target": ["autogroup:member"],
       "attr":   ["funnel"]
     }
   ]
   ```

   Pulsa **Save**. (Si prefieres limitarlo a tu PC, usa `"target": ["<tu-email>"]` o una etiqueta.)
3. Opcional pero recomendado: en <https://login.tailscale.com/admin/machines>, menú `...` de tu PC → **Disable key expiry**, para que el PC no se desconecte cada 180 días.

### 1.3 Publicar el API y obtener la URL

Desde `web-be`:

```powershell
cd C:\Users\<tu-usuario>\Documents\webtest\web-be
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\windows\funnel.ps1 start
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\windows\funnel.ps1 url
```

- `start` ejecuta `tailscale funnel --bg 3000`: publica `http://localhost:3000` en `https://<maquina>.<tailnet>.ts.net` (puerto 443) y queda activo aunque reinicies el PC.
- `url` imprime tu URL pública. **Anótala**: en esta guía la llamamos `https://<maquina>.<tailnet>.ts.net`.
- `status` muestra lo publicado; `reset` deja de publicar (`tailscale funnel reset`).

La primera vez el certificado HTTPS puede tardar uno o dos minutos.

---

## 2. Configurar `web-be/.env` para producción

Recomendado: crea en pgAdmin una base **solo para producción** (por ejemplo `flavorview_prod`), separada de la de desarrollo. Así el usuario root se crea con una contraseña nueva (ver §8) y tus pruebas no se mezclan con los datos reales.

Edita `web-be/.env` (no está en Git). Valores para este despliegue:

```dotenv
# start-api.ps1 fuerza NODE_ENV=production al arrancar; déjalo así igualmente
NODE_ENV=production
PORT=3000
GRAPHQL_PLAYGROUND=false

POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_USER=<usuario-postgres>
POSTGRES_PASSWORD=<contraseña-postgres>
POSTGRES_DB=flavorview_prod
POSTGRES_SSL=false

ROOT_USER_EMAIL=<email-root>
ROOT_USER_PASSWORD=<contraseña-root-NUEVA-y-larga>
ROOT_USER_FIRST_NAME=<nombre>
ROOT_USER_LAST_NAME=<apellido>

ACCESS_TOKEN_SECRET=<secreto-48-bytes-1>
REFRESH_TOKEN_SECRET=<secreto-48-bytes-2>
ACCESS_TOKEN_EXPIRATION=15m
REFRESH_TOKEN_EXPIRATION=7d

# El navegador nunca llama al API (las apps son BFF): no hace falta ningún origen
CORS_ORIGINS=
COOKIE_DOMAIN=
# Funnel es un proxy delante del API
TRUST_PROXY_HOPS=1
# Mismo valor en los tres proyectos de Vercel. Obligatorio en producción
FLAVORVIEW_INTERNAL_SECRET=<secreto-hex-64>

# Archivos (modelos 3D) en el disco del PC, servidos por el API en /files
STORAGE_DRIVER=local
STORAGE_LOCAL_PUBLIC_URL=https://<maquina>.<tailnet>.ts.net/files

# Fotogrametría KIRI. PUBLIC_API_URL activa el webhook de KIRI
PHOTOGRAMMETRY_PROVIDER=kiri
KIRI_API_KEY=<clave-kiri-NUEVA>
PUBLIC_API_URL=https://<maquina>.<tailnet>.ts.net
KIRI_WEBHOOK_SECRET=<secreto-hex-64-para-webhook>
```

Notas:

- `STORAGE_LOCAL_PUBLIC_URL` hace que las URLs de los modelos sean absolutas y públicas, para que el navegador las cargue desde Vercel.
- Con `PUBLIC_API_URL`, al arrancar el API escribe en el log la URL del webhook: `https://<maquina>.<tailnet>.ts.net/webhooks/kiri/<KIRI_WEBHOOK_SECRET>`. Configúrala como webhook en el panel de KIRI Engine.
- Qué cambia en modo producción (no rompe los BFF): GraphiQL e introspección apagados, errores de GraphQL sin trazas, cookies del API con `Secure` (los BFF leen la cabecera y emiten sus propias cookies), CSP de helmet activa, log de SQL solo errores y avisos. El `ValidationPipe` es el mismo que en desarrollo.

---

## 3. Arrancar el API en el PC

Todos los scripts están en `web-be/scripts/windows/` y solo usan herramientas incluidas en Windows.

### 3.1 Prueba manual

```powershell
cd C:\Users\<tu-usuario>\Documents\webtest\web-be
yarn install
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\windows\start-api.ps1
```

`start-api.ps1`:

1. Compila (`nest build`) si `dist/` no existe o es más vieja que `src/` (fuerza con `-Rebuild`).
2. Aplica las migraciones pendientes (sáltalo con `-SkipMigrations`).
3. Arranca `node --env-file=.env dist/main.js` con `NODE_ENV=production`.
4. Escribe todo en `web-be/logs/api.log` (rota a `api-<fecha>.log` al pasar de 10 MB y guarda los 10 últimos). La carpeta `logs/` está en `.gitignore`.

Si la base es nueva, crea el usuario root una sola vez (con el API compilado):

```powershell
node --env-file=.env dist/database/seed.js
```

Detén la prueba con `Ctrl+C`.

### 3.2 Que arranque solo al encender el PC

Abre **PowerShell como administrador** y ejecuta:

```powershell
cd C:\Users\<tu-usuario>\Documents\webtest\web-be
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\windows\install-startup-task.ps1
Start-ScheduledTask -TaskName 'FlavorView API'
```

- Registra la tarea **FlavorView API** en el Programador de tareas: arranca 1 minuto después de encender el PC, **aunque nadie haya iniciado sesión** (inicio "S4U", sin guardar tu contraseña), con tu usuario y tu `node`.
- Si el API se cae, `start-api.ps1 -Supervise` lo vuelve a levantar a los 15 s; si la tarea misma falla, el Programador la reinicia cada minuto.
- Para quitarla: `install-startup-task.ps1 -Uninstall`.
- Si cambias de versión de Node con nvm, vuelve a ejecutar el instalador.

### 3.3 Respaldo diario de la base

En PowerShell como administrador:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\windows\install-backup-task.ps1 -At 03:00
Start-ScheduledTask -TaskName 'FlavorView DB backup'   # prueba inmediata
```

- `backup-db.ps1` lee la conexión de `web-be/.env` y hace `pg_dump` en formato custom a `%USERPROFILE%\FlavorView-backups\db\<base>-<fecha>.dump`. Borra los de más de 14 días.
- La contraseña solo vive en `PGPASSWORD` dentro del proceso y nunca se imprime. Log: `web-be/logs/backup.log`.
- Si el PC estaba apagado a la hora programada, el respaldo corre al encenderlo.
- Restaurar (sobre una base vacía):

  ```powershell
  & "C:\Program Files\PostgreSQL\18\bin\pg_restore.exe" -h localhost -U <usuario-postgres> -d flavorview_prod --clean --if-exists "<ruta-del-respaldo>.dump"
  ```

- Copia de vez en cuando esa carpeta fuera del PC (OneDrive, un USB): un respaldo en el mismo disco no te salva si el disco muere.

---

## 4. Crear los tres proyectos en Vercel

El repo de web-fe no incluye el backend, y no hace falta: los tipos de GraphQL generados (`apps/*/graphql/generated/graphql.ts`) **están versionados en Git** y el build no ejecuta `codegen`. Regla: cada vez que cambies una query o el esquema, ejecuta `yarn codegen` en tu PC (con `web-be` al lado) y **commitea** los archivos generados.

Cada app tiene su `vercel.json` en su carpeta (`apps/web/vercel.json`, etc.) con:

```json
{
  "framework": "astro",
  "installCommand": "cd ../.. && yarn install --frozen-lockfile",
  "buildCommand": "cd ../.. && yarn turbo run build --filter=<app>",
  "regions": ["iad1"]
}
```

En Vercel, Astro usa el adaptador `@astrojs/vercel` (Vercel define `VERCEL=1` al compilar) y deja el resultado en `apps/<app>/.vercel/output`. En tu PC, sin esa variable, todo sigue igual que antes (`@astrojs/node`, `dist/server/entry.mjs`, los e2e).

### 4.1 Pasos (repítelos tres veces)

1. Sube (push) a GitHub el commit con estos cambios de despliegue.
2. En Vercel: **Add New… → Project → Import** el repo `FlavorView-Frontend`.
3. En la pantalla de configuración:

   | Campo | Menú | Admin | Consola |
   |---|---|---|---|
   | Project Name | `<menu>` (ej. `flavorview-menu`) | `<admin>` | `<console>` |
   | Root Directory (**Edit**) | `apps/web` | `apps/admin` | `apps/console` |
   | Framework Preset | Astro | Astro | Astro |

   - **Build Command / Install Command**: déjalos sin override; los toma de `vercel.json`.
   - **Output Directory**: **sin override, vacío**. Si aparece `dist` (o cualquier valor), desactiva el interruptor de override y bórralo. Con `@astrojs/vercel` la salida es `.vercel/output` y Vercel la detecta sola.
4. Abre **Environment Variables** y añade las de la tabla 4.2 (entorno *Production*).
5. Pulsa **Deploy**.
6. Después del primer deploy, en **Settings**:
   - **General → Node.js Version**: `22.x`.
   - **General → Root Directory**: activa *Include files outside of the Root Directory in the Build Step* (viene activado por defecto; es necesario porque el build se hace desde la raíz del monorepo).
   - **Functions → Function Region**: `Washington, D.C., USA (iad1)` (ya lo fija `vercel.json`; compruébalo).

El nombre del proyecto define el dominio: `https://<menu>.vercel.app`. Elige los nombres **antes** de imprimir QRs.

### 4.2 Variables de entorno por proyecto

`<api>` = `https://<maquina>.<tailnet>.ts.net`

| Variable | Menú (`apps/web`) | Admin (`apps/admin`) | Consola (`apps/console`) |
|---|---|---|---|
| `FLAVORVIEW_API_URL` | `<api>/graphql` | `<api>/graphql` | `<api>/graphql` |
| `FLAVORVIEW_INTERNAL_SECRET` | `<mismo secreto que web-be>` | `<mismo secreto>` | `<mismo secreto>` |
| `PUBLIC_ORIGIN` | `https://<menu>.vercel.app` | `https://<admin>.vercel.app` | `https://<console>.vercel.app` |
| `FLAVORVIEW_FILES_URL` | `<api>/files` | `<api>/files` | — |
| `FLAVORVIEW_WEB_URL` | — | `https://<menu>.vercel.app` | `https://<menu>.vercel.app` |

Detalles:

- Todas son secretos de servidor (`astro:env`, `access: 'secret'`): se leen en tiempo de ejecución, salvo **`PUBLIC_ORIGIN`, que además se lee al compilar** (`security.allowedDomains`). Si lo cambias, haz **Redeploy**.
- `FLAVORVIEW_INTERNAL_SECRET` también deriva la clave que firma las URLs de imágenes del menú: sin él, cada instancia de Vercel firmaría distinto y fallarían imágenes.

### 4.3 `PUBLIC_ORIGIN`

Es el origen exacto que ve el navegador (protocolo + dominio, sin barra final). El admin y la consola rechazan con 403 las mutaciones cuyo `Origin` no coincida. Por eso:

- Ponlo **solo en el entorno Production**. En los *Preview deployments* déjalo vacío (el chequeo usa entonces la URL de la propia petición).
- Si añades un dominio propio (ej. `admin.tudominio.com`), cambia `PUBLIC_ORIGIN` a ese dominio, haz Redeploy y usa siempre ese dominio.

### 4.4 URL base del QR (`FLAVORVIEW_WEB_URL`)

Los QR codifican `{FLAVORVIEW_WEB_URL}/menu/{slug}`. En el proyecto **admin** pon `FLAVORVIEW_WEB_URL=https://<menu>.vercel.app` (o tu dominio propio del menú) y haz Redeploy. Decide el dominio definitivo antes de imprimir: un QR impreso con otro dominio deja de funcionar si lo cambias después.

---

## 5. Verificar cada pieza

En el PC (PowerShell):

```powershell
# 1. El API responde en local
Invoke-RestMethod -Method Post -Uri http://localhost:3000/graphql -ContentType 'application/json' -Body '{"query":"{ ping }"}'

# 2. El API responde por Funnel (desde fuera)
Invoke-RestMethod -Method Post -Uri https://<maquina>.<tailnet>.ts.net/graphql -ContentType 'application/json' -Body '{"query":"{ ping }"}'

# 3. Un modelo 3D se sirve con el tipo y el CORS correctos (usa la URL de un modelo real)
curl.exe -sI -H "Origin: https://<menu>.vercel.app" https://<maquina>.<tailnet>.ts.net/files/scans/<uuid>/model.glb
#    Esperado: 200, Content-Type: model/gltf-binary, Access-Control-Allow-Origin: *,
#    Cross-Origin-Resource-Policy: cross-origin

# 4. La tarea y los logs
Get-ScheduledTask -TaskName 'FlavorView API' | Select-Object TaskName, State
Get-Content .\logs\api.log -Tail 30
```

En el navegador:

1. `https://<menu>.vercel.app/menu/<slug>`: carga el menú; las fotos salen por `/_image?...` con estado 200 (DevTools → Network).
2. Un plato con modelo 3D: el visor carga el `.glb` desde `*.ts.net` sin errores de CORS en la consola. En iPhone, el botón AR abre Quick Look con el `.usdz`.
3. `https://<admin>.vercel.app`: inicia sesión como dueño, guarda un cambio, descarga el QR y comprueba que apunta a `https://<menu>.vercel.app/menu/<slug>`.
4. `https://<console>.vercel.app`: inicia sesión como root.
5. Un escaneo 3D desde el móvil: las fotos suben (cada una ≤ 4 MB) y, al terminar KIRI, el log del API muestra la llamada al webhook.

---

## 6. Problemas comunes

**Error `STATIC_BUILD_NO_OUT_DIR`: "No Output Directory named "dist" found after the Build completed"**
Vercel trató el proyecto como estático. Causas: el Root Directory es la raíz del repo, el Framework Preset no es Astro, hay un override de Output Directory, o el commit desplegado es anterior al cambio de adaptador. Solución: Settings → General → Root Directory `apps/<app>`, Framework Preset **Astro**, Output Directory sin override; haz push del commit nuevo y **Redeploy** (sin "use existing build cache").

**Aviso "Workspaces can only be enabled in private projects" al instalar**
Es un aviso conocido de Yarn 1 en monorepos; todos los `package.json` ya tienen `"private": true`. No afecta al build.

**Aviso de Vercel sobre `engines.node`**
Las apps declaran `"node": ">=22.23.4 <23"`, así que Vercel usa Node 22. Fija igualmente *Node.js Version* = `22.x` en Settings.

**Las páginas del admin o la consola dan 502/500 y el log de Vercel dice `fetch failed`**
El API no es alcanzable: comprueba que la tarea está en *Running*, `funnel.ps1 status`, y que `FLAVORVIEW_API_URL` termina en `/graphql`.

**403 al guardar en el admin o la consola**
`PUBLIC_ORIGIN` no coincide con el dominio que usas (o está puesto en Preview). Corrígelo y Redeploy.

**`NODE_ENV=production requires FLAVORVIEW_INTERNAL_SECRET` en `logs/api.log`**
Falta el secreto en `web-be/.env` (mínimo 32 caracteres).

**`El puerto 3000 ya esta en uso` en el log**
Hay otro API corriendo (el de desarrollo, o una segunda copia). Detén `yarn start:dev`; la tarea reintenta sola.

**El modelo 3D no carga y la consola dice CORS**
Ejecuta la verificación 3 de §5. Si falta `Access-Control-Allow-Origin`, el API que corre es una compilación vieja: `start-api.ps1 -Rebuild`.

**Las imágenes del menú salen sin redimensionar (redirección 302 al original)**
El log de Vercel muestra el motivo (`Menu image served as the original...`). Revisa `FLAVORVIEW_FILES_URL` y que la imagen sea accesible desde Internet.

**Subir una foto de escaneo da 413**
Vercel limita el cuerpo de una petición a 4,5 MB. Las fotos se codifican a ≤ 4 MB en el móvil, así que no debería pasar; si pasa, avísalo como bug.

**Funnel dice que no está permitido**
Falta el atributo `funnel` en la ACL o HTTPS no está activado (§1.2).

**Después de reiniciar el PC el API no responde**
Espera 1–2 minutos (la tarea arranca con 1 minuto de retraso). Mira `logs/api.log` y el *Historial* de la tarea en el Programador de tareas.

---

## 7. Límites de este montaje

- **El PC debe estar encendido y conectado** siempre. Configura en Windows *Energía → Suspender: Nunca* (al menos con corriente). Si se apaga, el menú muestra error: no hay API.
- **Ancho de banda de subida**: cada modelo 3D (unos MB) y cada respuesta del API salen por la subida de tu conexión. Con pocos megas de subida, varios clientes abriendo modelos a la vez lo notarán. Las páginas del menú se cachean 60 s en la CDN de Vercel, lo que alivia el API.
- **Funnel** tiene límites de ancho de banda no publicados y es para uso moderado; si crece el tráfico, mueve los modelos a R2 (`STORAGE_DRIVER=s3`) o el API a un servidor.
- **Vercel Hobby es solo para uso no comercial** (términos de Vercel). Para cobrar a restaurantes necesitas Vercel Pro o una alternativa gratuita que permita uso comercial, como **Netlify** (plan gratis; requiere cambiar el adaptador a `@astrojs/netlify`). Otros límites de Hobby: 100 GB de transferencia al mes y 4,5 MB por petición.
- **Las cachés de imágenes del menú son en memoria por instancia** de función: una instancia nueva vuelve a descargar y redimensionar. Es correcto, solo algo más lento en frío.
- **Respaldos**: el respaldo diario queda en el mismo PC. Cópialo fuera con regularidad (§3.3).

---

## 8. Antes de publicar: rotar credenciales

Haz esto **antes** de dar las URLs a nadie:

1. **Clave de KIRI**: en el panel de KIRI Engine crea una API key nueva y revoca la anterior (la que se usó en desarrollo). Ponla en `KIRI_API_KEY`, genera un `KIRI_WEBHOOK_SECRET` nuevo y actualiza la URL del webhook en KIRI.
2. **Contraseña root**: hoy no hay pantalla para cambiarla. La forma limpia es la base de producción nueva (§2): pon una `ROOT_USER_PASSWORD` nueva y larga en `.env`, y ejecuta el seed (§3.1) sobre esa base; el seed crea el root con esa contraseña. Después **borra `ROOT_USER_PASSWORD` del `.env`** (solo se usa para crearlo).
3. **Secretos JWT y `FLAVORVIEW_INTERNAL_SECRET`**: usa valores nuevos, distintos de los de desarrollo (§0). Cambiar los JWT cierra todas las sesiones abiertas.
4. Reinicia el API para aplicar los cambios:

   ```powershell
   Stop-ScheduledTask -TaskName 'FlavorView API'
   Start-ScheduledTask -TaskName 'FlavorView API'
   ```

5. Si cambiaste `FLAVORVIEW_INTERNAL_SECRET`, actualízalo en los tres proyectos de Vercel y haz Redeploy.
