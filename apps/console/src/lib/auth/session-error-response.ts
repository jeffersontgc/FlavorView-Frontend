import { AUTH_MESSAGES, NO_STORE } from './constants';

const SERVICE_UNAVAILABLE_STATUS = 503;

// Shown when the API cannot confirm the session (down or 5xx): deny access, never render the page.
// The empty href reloads the same URL, so no user input is echoed into the markup.
const SESSION_ERROR_HTML = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width" />
    <title>Consola FlavorView</title>
  </head>
  <body style="font-family: system-ui, sans-serif; margin: 4rem auto; max-width: 32rem; padding: 0 1.5rem">
    <p role="alert">${AUTH_MESSAGES.SESSION_CHECK_FAILED}</p>
    <p><a href="">Reintentar</a></p>
  </body>
</html>`;

export const buildSessionErrorResponse = (): Response =>
  new Response(SESSION_ERROR_HTML, {
    status: SERVICE_UNAVAILABLE_STATUS,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': NO_STORE },
  });
