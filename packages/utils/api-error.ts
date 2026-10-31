import { API_ERROR_CODES } from './constans';

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export class ApiError extends Error {
  code: ApiErrorCode;
  status?: number;

  constructor(message: string, code: ApiErrorCode, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

export const toApiErrorCode = (value: unknown): ApiErrorCode =>
  API_ERROR_CODES.find((code) => code === value) ?? 'INTERNAL_SERVER_ERROR';
