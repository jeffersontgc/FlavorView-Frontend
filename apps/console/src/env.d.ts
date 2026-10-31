declare namespace App {
  interface Locals {
    // Set by the middleware on every protected request; always a root resolved through `me`
    // One-time success message left by the previous action; read and cleared by the middleware
    flash?: string;
    user?: import('./lib/auth/session-guard').MeUser;
  }
}
