declare namespace App {
  interface Locals {
    // Set by the middleware on every protected request; always an owner resolved through `me`
    user?: import('./lib/auth/session-guard').MeUser;
    // One-time success message left by the previous action; read and cleared by the middleware
    flash?: string;
  }
}
