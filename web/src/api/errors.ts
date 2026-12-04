import type { TFunction } from 'i18next';
import i18n from '../i18n';
import type { Problem } from './types';

/** A failed API call: a problem response (RFC 9457) or a network failure (status 0). */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly fields: { field: string; message: string }[];

  constructor(status: number, problem?: Partial<Problem>) {
    super(problem?.detail ?? problem?.title ?? `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = typeof problem?.code === 'string' ? problem.code : undefined;
    this.fields = problem?.errors ?? [];
  }
}

interface Result<D> {
  data?: D;
  error?: unknown;
  response: Response;
}

let onSessionLost: (() => void) | undefined;

/** Registers what to do when an authenticated call finds the session gone (401 `unauthenticated`). */
export function setSessionLostHandler(handler: (() => void) | undefined): void {
  onSessionLost = handler;
}

/**
 * Awaits an openapi-fetch call; returns the body (undefined for 204) or throws ApiError.
 * A 401 `unauthenticated` means the session ended (e.g. suspended): the handler drops it.
 * Login's 401 `invalid_credentials` is a different code and not a session loss.
 */
export async function call<D>(request: Promise<Result<D>>): Promise<D> {
  let result: Result<D>;
  try {
    result = await request;
  } catch {
    throw new ApiError(0);
  }
  if (!result.response.ok) {
    const body = result.error;
    const problem = typeof body === 'object' && body !== null ? (body as Partial<Problem>) : {};
    const error = new ApiError(result.response.status, problem);
    if (error.status === 401 && error.code === 'unauthenticated') onSessionLost?.();
    throw error;
  }
  return result.data as D;
}

const pascal = (code: string) =>
  code.replace(/(^|_)([a-z0-9])/g, (_, __, c: string) => c.toUpperCase());

/** Localized message for a problem response; an unknown code falls back to its HTTP status. */
export function errorMessage(t: TFunction, error: unknown): string {
  if (!(error instanceof ApiError)) return t('errorGeneric');
  if (error.status === 0) return t('errorNetwork');
  if (error.code) {
    const key = `errorCode${pascal(error.code)}`;
    if (i18n.exists(key)) return t(key);
  }
  const status = error.status >= 500 ? 500 : error.status;
  const key = `errorStatus${status}`;
  return i18n.exists(key) ? t(key) : t('errorGeneric');
}

const FIELD_KEYS: Record<string, string> = {
  email: 'validEmail',
  password: 'validPasswordMin',
  new_password: 'validPasswordMin',
  handle: 'validHandle',
  display_name: 'validDisplayNameMax',
};

/** Localized per-field messages of a `validation_failed` problem (known fields only). */
export function fieldMessages(t: TFunction, error: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (error instanceof ApiError && error.code === 'validation_failed') {
    for (const f of error.fields) {
      const key = FIELD_KEYS[f.field];
      if (key) out[f.field] = t(key);
    }
  }
  return out;
}
