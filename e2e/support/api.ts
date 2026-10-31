import { readFileSync } from 'node:fs';
import { DISH_PHOTO_FILE } from './paths';
import { getRuntime } from './runtime';

// Direct calls to the E2E API (GraphQL and the REST photo upload), for setting up data and for checking what
// the screens claim. Tokens stay in memory

export type GraphqlError = { message: string; extensions?: { code?: string } };
export type GraphqlResult<Data> = { data: Data | null; errors: GraphqlError[] };

export class ApiError extends Error {
  constructor(readonly codes: string[], message: string) {
    super(message);
  }
}

const UNAUTHENTICATED_CODE = 'UNAUTHENTICATED';

export const requestGraphql = async <Data>(
  query: string,
  variables: Record<string, unknown> = {},
  token?: string,
): Promise<GraphqlResult<Data>> => {
  const response = await fetch(getRuntime().graphqlUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ query, variables }),
  });
  const json = (await response.json()) as { data?: Data | null; errors?: GraphqlError[] };
  return { data: json.data ?? null, errors: json.errors ?? [] };
};

const toApiError = (errors: GraphqlError[]): ApiError =>
  new ApiError(
    errors.map(({ extensions }) => extensions?.code ?? 'UNKNOWN'),
    errors.map(({ message, extensions }) => `${extensions?.code ?? 'UNKNOWN'}: ${message}`).join(' | '),
  );

const SIGN_IN_MUTATION = 'mutation SignIn($args: SignInInput!) { signIn(args: $args) { accessToken } }';

export const signIn = async (email: string, password: string): Promise<string> => {
  const { data, errors } = await requestGraphql<{ signIn: { accessToken: string } }>(SIGN_IN_MUTATION, {
    args: { email, password },
  });
  if (!data) throw toApiError(errors);
  return data.signIn.accessToken;
};

export type GraphqlCaller = {
  <Data>(query: string, variables?: Record<string, unknown>): Promise<Data>;
  result: <Data>(query: string, variables?: Record<string, unknown>) => Promise<GraphqlResult<Data>>;
  token: () => Promise<string>;
};

// A signed-in caller. The access token lasts 15 min, so an UNAUTHENTICATED answer signs in again once
export const createGraphqlCaller = (email: string, password: string): GraphqlCaller => {
  let tokenPromise: Promise<string> | null = null;
  const token = (): Promise<string> => {
    tokenPromise ??= signIn(email, password).catch((error: unknown) => {
      tokenPromise = null;
      throw error;
    });
    return tokenPromise;
  };

  const result = async <Data>(query: string, variables: Record<string, unknown> = {}): Promise<GraphqlResult<Data>> => {
    const first = await requestGraphql<Data>(query, variables, await token());
    if (!first.errors.some(({ extensions }) => extensions?.code === UNAUTHENTICATED_CODE)) return first;
    tokenPromise = null;
    return requestGraphql<Data>(query, variables, await token());
  };

  const call = async <Data>(query: string, variables: Record<string, unknown> = {}): Promise<Data> => {
    const { data, errors } = await result<Data>(query, variables);
    if (!data || errors.length > 0) throw toApiError(errors);
    return data;
  };

  return Object.assign(call, { result, token });
};

// Error codes of a call that must fail (empty when it succeeded)
export const getErrorCodes = (result: GraphqlResult<unknown>): string[] =>
  result.errors.map(({ extensions }) => extensions?.code ?? 'UNKNOWN');

export type ScanRing = 'low' | 'mid' | 'top';

export type PhotoUploadResult = { status: number; body: unknown };

let dishPhoto: Buffer | null = null;

const readDishPhoto = (): Buffer => {
  dishPhoto ??= readFileSync(DISH_PHOTO_FILE);
  return dishPhoto;
};

// POST /dish-scans/:uuid/photos straight to the API, as the BFF relays it
export const uploadPhotoToApi = async (token: string, scanUuid: string, index: number, ring: ScanRing): Promise<PhotoUploadResult> => {
  const form = new FormData();
  form.append('photo', new Blob([new Uint8Array(readDishPhoto())], { type: 'image/jpeg' }), `${index}.jpg`);
  form.append('index', String(index));
  form.append('ring', ring);
  const response = await fetch(`${getRuntime().apiUrl}/dish-scans/${scanUuid}/photos`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
    body: form,
  });
  const text = await response.text();
  return { status: response.status, body: text ? (JSON.parse(text) as unknown) : null };
};
