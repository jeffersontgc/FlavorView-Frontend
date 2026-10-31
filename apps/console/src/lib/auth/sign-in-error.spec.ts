import { describe, expect, it } from 'vitest';
import { ApiError } from '@flavorview/utils/api-error';
import { toSignInActionError } from './sign-in-error';

describe('toSignInActionError', () => {
  it('maps rejected credentials to the credentials message', () => {
    const error = toSignInActionError(new ApiError('Email or password are invalid', 'UNAUTHENTICATED'));

    expect(error.code).toBe('UNAUTHORIZED');
    expect(error.message).toBe('Correo o contraseña incorrectos');
  });

  it.each([
    ['tagged with its code', new ApiError('Too Many Requests', 'TOO_MANY_REQUESTS')],
    // What the API answers today: the throttler error is not tagged with a code
    ['only recognizable by its message', new ApiError('ThrottlerException: Too Many Requests', 'INTERNAL_SERVER_ERROR')],
  ])('maps a rate limit %s to the wait message', (_label, apiError) => {
    const error = toSignInActionError(apiError);

    expect(error.code).toBe('TOO_MANY_REQUESTS');
    expect(error.message).toBe('Demasiados intentos de inicio de sesión. Espera unos minutos e inténtalo de nuevo.');
  });

  it('keeps the network message when the API is unreachable', () => {
    const error = toSignInActionError(new ApiError('No se pudo conectar con el servidor', 'NETWORK_ERROR'));

    expect(error.code).toBe('SERVICE_UNAVAILABLE');
    expect(error.message).toBe('No se pudo conectar con el servidor');
  });

  it('never shows an unexpected API message', () => {
    const error = toSignInActionError(new ApiError('relation "users" does not exist', 'INTERNAL_SERVER_ERROR'));

    expect(error.message).toBe('No se pudo iniciar sesión. Inténtalo de nuevo.');
  });
});
