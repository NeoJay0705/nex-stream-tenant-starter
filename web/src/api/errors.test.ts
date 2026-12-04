import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { TFunction } from 'i18next';
import i18n, { initI18n } from '../i18n';
import en from '../i18n/en.json';
import { ApiError, call, errorMessage, setSessionLostHandler } from './errors';

const t = ((key: string) => i18n.t(key)) as unknown as TFunction;

beforeAll(async () => {
  // initI18n sets <html lang>; the node test environment has no document.
  vi.stubGlobal('document', { documentElement: {} });
  await initI18n();
  await i18n.changeLanguage('en');
});

describe('errorMessage', () => {
  it('maps a known problem code to its localized text', () => {
    expect(errorMessage(t, new ApiError(403, { code: 'suspended' }))).toBe(en.errorCodeSuspended);
    expect(errorMessage(t, new ApiError(401, { code: 'invalid_credentials' }))).toBe(
      en.errorCodeInvalidCredentials,
    );
  });

  it('falls back to a generic message by HTTP status for an unknown code', () => {
    expect(errorMessage(t, new ApiError(404, { code: 'no_such_code' }))).toBe(en.errorStatus404);
    expect(errorMessage(t, new ApiError(429))).toBe(en.errorStatus429);
    expect(errorMessage(t, new ApiError(503, { code: 'weird' }))).toBe(en.errorStatus500);
    expect(errorMessage(t, new ApiError(418))).toBe(en.errorGeneric);
  });

  it('reports a network failure (status 0)', () => {
    expect(errorMessage(t, new ApiError(0))).toBe(en.errorNetwork);
  });

  it('uses the generic message for a non-ApiError', () => {
    expect(errorMessage(t, new Error('x'))).toBe(en.errorGeneric);
  });
});

describe('call', () => {
  const failing = (status: number, body: unknown) =>
    Promise.resolve({ error: body, response: new Response(null, { status }) });

  it('turns a network failure into ApiError(0)', async () => {
    await expect(call(Promise.reject(new TypeError('fetch failed')))).rejects.toMatchObject({
      status: 0,
    });
  });

  it('signals a lost session on 401 unauthenticated only', async () => {
    const lost = vi.fn();
    setSessionLostHandler(lost);
    await expect(call(failing(401, { code: 'invalid_credentials' }))).rejects.toBeInstanceOf(
      ApiError,
    );
    await expect(call(failing(403, { code: 'suspended' }))).rejects.toBeInstanceOf(ApiError);
    expect(lost).not.toHaveBeenCalled();
    await expect(call(failing(401, { code: 'unauthenticated' }))).rejects.toBeInstanceOf(ApiError);
    expect(lost).toHaveBeenCalledOnce();
    setSessionLostHandler(undefined);
  });
});
