import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { print } from 'graphql';
import { ApiError, toApiErrorCode } from './api-error';
import { buildForwardingHeaders } from './forwarded-client';
import { NETWORK_ERROR_MESSAGE, UNEXPECTED_ERROR_MESSAGE } from './constans';

export type GraphQLResponse<TResult> = { data: TResult; setCookies: string[] };

export type RequestOptions = { apiUrl: string; accessToken?: string; cookieHeader?: string };

type GraphQLPayload<TResult> = {
  data?: TResult | null;
  errors?: { message: string; extensions?: { code?: unknown } }[];
};

const buildHeaders = ({ accessToken, cookieHeader }: RequestOptions): Record<string, string> => ({
  'content-type': 'application/json',
  ...buildForwardingHeaders(),
  ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
  ...(cookieHeader ? { cookie: cookieHeader } : {}),
});

const readPayload = async <TResult>(response: Response): Promise<GraphQLPayload<TResult> | null> => {
  try {
    return (await response.json()) as GraphQLPayload<TResult>;
  } catch {
    return null;
  }
};

export const requestGraphQL = async <TResult, TVariables>(
  document: TypedDocumentNode<TResult, TVariables>,
  variables: TVariables,
  options: RequestOptions,
): Promise<GraphQLResponse<TResult>> => {
  let response: Response;
  try {
    response = await fetch(options.apiUrl, {
      method: 'POST',
      headers: buildHeaders(options),
      body: JSON.stringify({ query: print(document), variables }),
    });
  } catch {
    throw new ApiError(NETWORK_ERROR_MESSAGE, 'NETWORK_ERROR');
  }

  const payload = await readPayload<TResult>(response);
  const firstError = payload?.errors?.[0];
  if (firstError) {
    throw new ApiError(firstError.message, toApiErrorCode(firstError.extensions?.code), response.status);
  }
  if (!response.ok || !payload?.data) {
    throw new ApiError(UNEXPECTED_ERROR_MESSAGE, 'INTERNAL_SERVER_ERROR', response.status);
  }

  return { data: payload.data, setCookies: response.headers.getSetCookie() };
};
