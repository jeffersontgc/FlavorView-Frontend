# Escaneo 3D de platos — diseño

Fecha: 2026-10-31 · Repos: `web-be` (API) y `web-fe` (`apps/admin`) · Estado: borrador para aprobación

## 1. Intención

El owner del restaurante tiene que poder crear el modelo 3D de un plato **él mismo, con su teléfono**, sin apps externas ni conocimientos técnicos. Así los clientes ven el plato real sobre su mesa con realidad aumentada (`<model-viewer>`: Scene Viewer / WebXR en Android, Quick Look en iOS). Hoy el admin solo acepta pegar URLs de `.glb` / `.usdz`, y casi ningún owner sabe producirlos. Este flujo los produce.

La calidad del escaneo depende casi por completo de **cómo se toman las fotos**. Por eso el corazón de la funcionalidad es la **guía en vivo**, no un botón de cámara.

## 2. Quién, dónde y con qué (decidido por el usuario)

- **Quién:** el owner.
- **KIRI:** el usuario creó la cuenta; `KIRI_API_KEY` está en `web-be/.env`. Se usa un proveedor simulado en los tests.
- **Dónde:** el plato recién servido, en una mesa del restaurante, antes o después del servicio.
- **Con qué:** su propio teléfono. Lo más común será un Android de gama media; algunos tendrán iPhone.
- **Solo móvil.** En computadora no se abre la cámara: se muestra un QR que abre ese mismo plato en el teléfono, más la ruta manual ("Menú → este plato → Escanear plato").

## 3. Objetivos, no objetivos y anti-objetivos

**Objetivos**
- Un owner sin experiencia obtiene un modelo usable en un intento, en ~2 minutos de captura más unos minutos de proceso.
- Modelo apto para AR: `.glb` y `.usdz`, ≤ 5 MB cada uno, apoyado en la mesa (base en Y = 0), en tamaño real (escala 1:1 en metros), centrado.
- Nada se publica sin que el owner lo apruebe ("Usar en el menú").

**No objetivos (por ahora)**
- Reconstrucción en el propio teléfono, LiDAR o apps nativas: el navegador no tiene acceso a eso.
- Edición del modelo (recortar, pintar). Si sale mal, se vuelve a escanear.
- Notificaciones push o correo cuando el modelo está listo.
- Escaneo en computadora.

**Anti-objetivos (sería un fracaso aunque "funcione")**
- Un modelo que no se parece al plato real. Por eso no se usa IA de imagen a 3D.
- Un plato flotando, hundido o gigante en la mesa del cliente.
- Un modelo pesado que tarda en cargar con datos móviles.
- Perder un escaneo de 2 minutos por un corte de internet.
- Cobrar un escaneo en el servicio externo que luego no se puede usar por algo evitable, como pocas fotos o fotos movidas.

## 4. El flujo (bocetos aprobados)

Referencia visual: `web-fe/docs/design/admin-bocetos/escaneo-3d.html`. El usuario eligió la **guía 4A, anillo de progreso**; la 4B queda descartada.

1. **Desde el plato:** en el inspector del plato (crear o editar), una tarjeta "Dale vida en 3D" con el botón **"Escanear plato"** y la línea "Unos 2 minutos · 1 vuelta alrededor del plato". Solo en móvil.
   - Un plato nuevo se guarda primero y luego se escanea: el escaneo se ata a un plato existente.
2. **Prepara la escena** (paso 1 de 2), con cinco consejos visuales:
   - luz pareja y suave, sin foco directo ni flash;
   - espacio para dar la vuelta, lejos de la pared;
   - superficie mate y lisa, sin vidrio, metal ni manteles con dibujos;
   - el plato como se sirve, borde limpio, sin cubiertos ni vasos;
   - no mover el plato.
   - Incluye "No volver a mostrar".
3. **Cómo moverte** (paso 2 de 2):
   - un dibujo de las tres vueltas: **baja** a la altura del borde y a un brazo, **media** inclinando hacia el plato, **arriba** casi encima;
   - el botón "Abrir cámara", que pide permiso de cámara y de sensores de movimiento.
4. **Cámara a pantalla completa (4A):** cámara trasera, sin barras del navegador.
   - Controles encima: salir, pestañas Baja / Media / Arriba, ayuda, linterna (si el teléfono la expone), pausa/reanudar y deshacer la última toma.
   - **Retícula** elíptica donde va el plato.
   - **Nivel** vertical a la derecha, que indica la altura e inclinación correcta de la vuelta actual.
   - **Anillo de progreso** grande con el porcentaje de la vuelta actual. Al completar una vuelta pasa a la siguiente, con una vibración corta.
   - Contador "N fotos · captura automática".
   - **Captura automática:** toma una foto cada vez que el owner avanza unos grados alrededor del plato, **solo si pasa los controles de calidad** (§5). El disparo manual queda como apoyo.
   - **Avisos en vivo**, de uno en uno, siempre con texto y no solo color: "Muy oscuro · acércate a la luz", "Más despacio", "Un paso atrás" / "Acércate", "Centra el plato", "Endereza el teléfono", y "Bien · sigue caminando despacio".
   - No deja terminar con la vuelta incompleta; sí deja salir, guardando lo capturado.
5. **Revisión:**
   - número de fotos, cobertura en % y fotos descartadas ("Descartamos 2 fotos movidas. No hace falta repetirlas");
   - si falta un sector, ofrece volver solo a ese sector;
   - campo **"Diámetro del plato (cm)"**, por defecto 27, para el tamaño real (§6);
   - la subida es reanudable ("Si se corta el internet, sigue desde donde quedó");
   - botón **"Crear modelo 3D"**.
6. **Procesando:** etapas visibles:
   - Fotos recibidas;
   - Armando la forma;
   - Pintando texturas;
   - Ajustando al tamaño real y aligerando;
   - Preparando para iPhone y Android.

   Se puede cerrar la pantalla; el estado se ve en el plato y en Inicio.
7. **Resultado:**
   - visor 3D;
   - **"Ver en mi mesa (AR)"**, para probarlo en su propia mesa;
   - **"Usar en el menú"**, que asigna el `.glb` y el `.usdz` al plato;
   - **"Volver a escanear"**.
   - Si falla: el mensaje claro de por qué y "Intentar de nuevo".

## 5. Captura y calidad en el navegador

Solo usa APIs del navegador: `getUserMedia` con la cámara trasera a la mayor resolución disponible, `DeviceOrientationEvent` y `navigator.vibrate`. En iOS, el permiso de orientación se pide con el gesto de "Abrir cámara". La linterna va por `applyConstraints({ torch })` y el botón se oculta si no está disponible.

**Ángulo alrededor del plato.** Se mide con el giro del teléfono (brújula / `alpha`) relativo al inicio de la vuelta. Cada vuelta se divide en sectores de ~10°, y un sector se llena con al menos una foto buena. La inclinación (`beta`) define en qué vuelta se está y alimenta el nivel.

**Controles de calidad por foto, antes de aceptarla:**
- nitidez (varianza del laplaciano sobre una miniatura);
- exposición (brillo medio y recortes);
- movimiento (cambio de orientación entre cuadros);
- plato dentro de la retícula (contraste o bordes en la zona central).

Los umbrales se calibran con pruebas reales.

**Objetivo de captura:** 3 vueltas, unas 70 fotos en total (24 + 24 + 16 aproximadamente), con un mínimo duro de **20** (límite de KIRI) y un máximo de **150**. Las fotos se guardan en el teléfono (IndexedDB) a medida que se toman, para no perderlas si la página se recarga.

**Pantalla:** se pide `wakeLock` durante la captura para que no se apague, y se respeta `prefers-reduced-motion`.

## 6. Reconstrucción y procesamiento (servidor)

**Proveedor:** API de fotogrametría de **KIRI Engine** (decisión del usuario), detrás de un adaptador `PhotogrammetryProvider` para poder cambiarlo.

Datos verificados en su documentación (2026-10-31):
- `POST https://api.kiriengine.app/api/v1/open/photo/image` con `Authorization: Bearer <key>`.
- Parámetros: `imagesFiles` (entre 20 y 300 imágenes), `modelQuality`, `textureQuality`, `isMask` (enmascarado automático del objeto, que debe ir activado para separar el plato de la mesa), `textureSmoothing` (apagado) y `fileFormat` (`obj, fbx, stl, ply, glb, gltf, usdz, xyz`).
- La respuesta trae un `serialize` que identifica el trabajo.
- Hay webhooks: avisa los cambios de estado con un POST, exige un 200 y reintenta hasta 3 veces.
- Los modelos se borran a los **3 días**, así que hay que descargarlos apenas estén listos.
- Precio: 1 crédito (1 US$) por trabajo; recarga mínima de 500 créditos; cuenta de prueba con 10 a 20 créditos gratis. La API está "en pruebas" y el costo puede cambiar.

**Pipeline** (cola de trabajos en web-be, reintentable):
1. Recibe las fotos subidas por partes (reanudable) en el almacenamiento.
2. Valida mínimo y máximo de fotos y crea el trabajo en KIRI.
3. Espera el webhook, con *polling* de respaldo.
4. Descarga el modelo enseguida.
5. Optimiza con `@gltf-transform`:
   - centra y apoya la base en Y = 0;
   - escala con el diámetro indicado, para que el ancho del plato sea el real;
   - reduce texturas (máx. 2048 px, WebP o KTX2);
   - comprime geometría (Draco o meshopt);
   - objetivo ≤ 5 MB.
6. Genera el `.usdz` desde el `.glb` optimizado.
7. Guarda ambos en el almacenamiento y marca el escaneo como **listo**. Borra las fotos.

**Almacenamiento** (decisión mía): adaptador con disco local en desarrollo y Cloudflare R2 o S3 en producción. Esto adelanta la "subida de archivos" que estaba en fase 2. Los modelos se sirven por URL pública estable y la subida va con URLs firmadas o por partes a través de la API.

**Seguridad:**
- solo OWNER y solo sobre platos de su restaurante (el restaurante sale de la sesión);
- validación de tipo y tamaño de cada foto;
- la clave de KIRI vive solo en `web-be/.env`;
- el webhook se verifica (firma o secreto, según KIRI) y es idempotente.

## 7. Datos (propuesta para el constructor)

Tabla `dish_scans`, con id serial y `uuid`, como el resto del proyecto:
- `dish_id`;
- `status`: `capturing`, `uploading`, `queued`, `processing`, `optimizing`, `ready`, `failed`, `applied`, `discarded`;
- `provider` y `provider_job_id` (el `serialize` de KIRI);
- `photos_count`, `coverage`, `plate_diameter_cm`;
- `glb_url`, `usdz_url`, `size_bytes`;
- `failure_reason`;
- timestamps.

"Usar en el menú" copia las URLs a `dishes.model_glb_url` y `dishes.model_usdz_url`. Un plato puede tener varios escaneos; solo uno aplicado.

## 7.1 Decisiones del constructor ya tomadas (decisión mía, revisables)

- **Cola de trabajos sin Redis.** El proyecto no usa Docker y no tiene Redis, así que la cola vive en Postgres: tabla de trabajos o `pg-boss`. Corre dentro del mismo proceso de web-be, con reintentos y backoff.
- **Servidor de producción:** se asume un proceso Node de larga vida (VPS o similar), no serverless. Así hay un worker siempre activo y se pueden usar herramientas nativas para el `.usdz`.
- **Webhook y polling.**
  - En desarrollo no hay URL pública, así que el estado de KIRI se consulta por *polling*.
  - El webhook se activa cuando exista `PUBLIC_API_URL`, y el polling queda como respaldo.
- **Reintentos que no cobran de nuevo.** Si falla la descarga u optimización, se reintenta solo ese paso, sin crear otro trabajo en KIRI. Si falla el trabajo en KIRI, no se reenvía solo: el owner ve "Intentar de nuevo", que es un trabajo nuevo y cuenta como escaneo nuevo.
- **Almacenamiento:**
  - disco local en desarrollo, servido por la API bajo `/files/models/...`;
  - Cloudflare R2 en producción, con dominio público propio;
  - los `.usdz` se sirven con `Content-Type: model/vnd.usdz+zip` para Quick Look;
  - la validación de `dishes.model_glb_url` / `model_usdz_url` (`MODEL_URL_PATTERNS`) se amplía para aceptar ese dominio.
- **Reemplazo del modelo.** Si el plato ya tiene un modelo (pegado o de otro escaneo), "Usar en el menú" pide confirmación ("Este plato ya tiene un modelo 3D; se reemplazará"). El historial de escaneos del plato se guarda: el owner puede volver a aplicar uno anterior que siga `ready`. Los archivos de escaneos descartados se borran; las fotos se borran siempre al terminar.
- **Móvil.** El admin ya funciona en el teléfono (login, layout con barra inferior y el inspector como hoja a pantalla completa, verificados a 390 px), así que no hace falta un paso previo. El QR de escritorio abre la URL del plato y, si el teléfono no tiene sesión, pasa por el login con `next` de vuelta al plato.

## 7.2 Acceso a AR por restaurante (decisión del usuario)

- **Columnas nuevas en `restaurants`:**
  - `ar_dishes_active` (booleano, por defecto `false`): si está en `true`, el restaurante puede tener platos en AR / 3D.
  - `ar_dishes_limit` (entero): el límite que negociaron el root y el owner. Ejemplo del usuario: "negociamos 20 platos con imagen 3D".
- **El cobro se arregla fuera del sistema**, en persona entre el root y el owner. El sistema no cobra ni registra pagos.
- **El root activa el acceso y cambia el límite desde la consola**, en el detalle o la edición del restaurante.
- **Restaurante sin `ar_dishes_active`** *(decisión mía, revisable)*:
  - el botón "Escanear plato" no aparece, y en su lugar se muestra "Los platos en 3D no están activos para tu restaurante. Escríbenos para activarlos";
  - el menú público no muestra los modelos;
  - los modelos existentes no se borran.
- **Qué cuenta el límite** (decisión del usuario): **platos con modelo 3D**, no escaneos.
  - Volver a escanear un plato que ya tiene modelo, o que ya consumió su cupo, no gasta otro.
  - Cada plato tiene un **máximo de 3 escaneos** enviados a KIRI, para proteger el saldo. Los intentos que se cancelan antes de enviarse a KIRI no cuentan.
  - Un plato ocupa cupo desde que su primer escaneo se envía a KIRI.
  - Si se borra el plato o se quita su modelo, el cupo se libera.
- **Límite alcanzado:** el owner ve claramente cuántos le quedan ("12 de 20 platos en 3D"). Al llegar al límite ve un mensaje en lugar del botón, salvo en los platos que ya tienen cupo.
- **El límite se valida en la API** antes de crear el trabajo en KIRI, no solo en la interfaz.
- **Ajustes del root:** si baja el límite por debajo de lo usado, los modelos existentes se quedan y solo se bloquean los platos nuevos.

## 8. Restricciones

- Móvil primero. Botones de 44 px mínimo, legibles a pleno sol, una mano.
- Mismo diseño y paleta del admin (layout B con paleta A); la cámara usa controles oscuros translúcidos.
- Español en la interfaz; identificadores en inglés; reglas del usuario (`frontend.md`, `nestjs.md`).
- `<model-viewer>` ya está en el admin y se reutiliza para el resultado.

## 9. Lo que queda para el constructor

- Umbrales exactos de los controles de calidad y del avance por sector, calibrados en teléfonos reales: un Android de gama media y un iPhone.
- La librería de conversión a `.usdz` en el servidor.
- El formato exacto que se pide a KIRI. Pedir `glb` y generar el `usdz` nosotros, o pedir ambos si no cuesta un trabajo extra: confirmar en su documentación de descarga.
- Cómo se ve el QR "abrir en el teléfono" en computadora: reutiliza el componente QR del admin con la URL del plato.

## 10. Riesgos conocidos

- **La brújula de los Android baratos es imprecisa.** El avance por ángulo se apoya también en el número de fotos buenas por vuelta, y si el sensor no es fiable cae a un modo "por fotos". Esto hay que probarlo en un teléfono real antes de dar la funcionalidad por terminada.
- **La comida brillante** (salsas) o transparente (bebidas, gelatinas) sale peor en fotogrametría. Se avisa en los consejos; KIRI tiene un modo "Featureless" que podría probarse después.
- **Costo:** cada escaneo cuesta ~1 US$ (recarga mínima 500 US$). Lo controlan `ar_dishes_active`, `ar_dishes_limit` y el tope de 3 escaneos por plato (§7.2); el cobro al restaurante es personal, fuera del sistema.
