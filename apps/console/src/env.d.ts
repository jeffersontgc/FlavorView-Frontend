declare namespace App {
  interface Locals {
    // Set by the middleware on every protected request; always a root resolved through `me`
    user?: import('./lib/auth/session-guard').MeUser;
  }
}
