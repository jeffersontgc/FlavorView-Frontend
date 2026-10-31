import type { AstroCookies } from 'astro';
import { FLAVORVIEW_API_URL } from 'astro:env/server';
import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { requestGraphQL, type GraphQLResponse, type RequestOptions } from '@flavorview/utils/api-client';
import { readSessionTokens } from './auth/session-cookies';

type ApiCallOptions = Omit<RequestOptions, 'apiUrl'>;

// Calls the API without a console session (sign in, refresh, sign out with a known token)
export const callApi = <TResult, TVariables>(
  document: TypedDocumentNode<TResult, TVariables>,
  variables: TVariables,
  options: ApiCallOptions = {},
): Promise<GraphQLResponse<TResult>> => requestGraphQL(document, variables, { ...options, apiUrl: FLAVORVIEW_API_URL });

// Calls the API as the signed-in root, with the access token of the console cookie
export const apiRequest = <TResult, TVariables>(
  document: TypedDocumentNode<TResult, TVariables>,
  variables: TVariables,
  context: { cookies: AstroCookies },
): Promise<GraphQLResponse<TResult>> =>
  callApi(document, variables, { accessToken: readSessionTokens(context.cookies).accessToken });
