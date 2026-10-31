import type { AstroCookies } from 'astro';
import { FLAVORVIEW_API_URL } from 'astro:env/server';
import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { requestGraphQL, type GraphQLResponse } from '@flavorview/utils/api-client';
import { readSessionTokens } from './auth/session-cookies';

// Calls the API as the signed-in owner, with the access token of the panel cookie
export const apiRequest = <TResult, TVariables>(
  document: TypedDocumentNode<TResult, TVariables>,
  variables: TVariables,
  context: { cookies: AstroCookies },
): Promise<GraphQLResponse<TResult>> =>
  requestGraphQL(document, variables, {
    apiUrl: FLAVORVIEW_API_URL,
    accessToken: readSessionTokens(context.cookies).accessToken,
  });
