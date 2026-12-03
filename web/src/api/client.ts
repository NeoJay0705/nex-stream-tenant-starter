import createClient from 'openapi-fetch';
import type { paths } from './schema';

// Same origin as the app: the dev server proxies /v1 (cookies, no CORS). Paths in the contract
// are relative to the `/v1` server URL.
export const api = createClient<paths>({ baseUrl: '/v1' });
