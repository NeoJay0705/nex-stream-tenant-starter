import { SaasError } from './errors.js';
import type {
  BroadcastPage,
  CreateLiveStreamInput,
  ListBroadcastsParams,
  LiveStream,
  Renditions,
  SaasBroadcast,
  SaasClient,
} from './types.js';

export interface SaasClientOptions {
  /** Without trailing slash; the S1 routes are under `/v1`. */
  baseUrl: string;
  /** Sent as `Authorization: Bearer <apiKey>`; never logged. */
  apiKey: string;
  /** Per call; default 5 s (BD7). */
  timeoutMs?: number;
  /** Test hook. */
  fetch?: typeof fetch;
}

export const SAAS_TIMEOUT_MS = 5000;

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): boolean => typeof v === 'string';

function isLiveStream(v: unknown): v is LiveStream {
  return (
    isObject(v) &&
    str(v.id) &&
    str(v.playback_url) &&
    str(v.ingest_url) &&
    str(v.stream_key) &&
    (v.renditions === 'source_only' || v.renditions === 'abr') &&
    typeof v.enabled === 'boolean'
  );
}

function isBroadcast(v: unknown): v is SaasBroadcast {
  return (
    isObject(v) &&
    str(v.id) &&
    str(v.live_stream_id) &&
    (v.status === 'live' || v.status === 'interrupted' || v.status === 'ended') &&
    (v.renditions === 'source_only' || v.renditions === 'abr') &&
    str(v.created_at) &&
    (v.started_at === null || str(v.started_at)) &&
    (v.ended_at === null || str(v.ended_at))
  );
}

function isPage(v: unknown): v is BroadcastPage {
  return (
    isObject(v) &&
    Array.isArray(v.data) &&
    v.data.every(isBroadcast) &&
    (v.next_cursor === null || str(v.next_cursor))
  );
}

/** Reads a problem+json body without trusting it; anything else gives null. */
function parseProblem(text: string): SaasError['problem'] {
  try {
    const body: unknown = JSON.parse(text);
    if (!isObject(body)) return null;
    const problem: NonNullable<SaasError['problem']> = {};
    if (typeof body.code === 'string') problem.code = body.code;
    if (typeof body.title === 'string') problem.title = body.title;
    if (typeof body.detail === 'string') problem.detail = body.detail;
    return problem;
  } catch {
    return null;
  }
}

/** The typed S1 client (BD7): Bearer key, 5 s timeout, problem+json errors as `SaasError`. */
export function createSaasClient(options: SaasClientOptions): SaasClient {
  const base = options.baseUrl.replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? SAAS_TIMEOUT_MS;
  const doFetch = options.fetch ?? fetch;

  /** `route` is the path template used in error messages (no ids, no query). */
  async function request(
    method: string,
    route: string,
    path: string,
    body?: unknown,
  ): Promise<unknown> {
    const label = `SaaS ${method} ${route}`;
    const headers: Record<string, string> = {
      authorization: `Bearer ${options.apiKey}`,
      accept: 'application/json',
    };
    if (body !== undefined) headers['content-type'] = 'application/json';
    let res: Response;
    let text: string;
    try {
      res = await doFetch(`${base}/v1${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
      text = await res.text();
    } catch (err) {
      const timedOut = err instanceof Error && err.name === 'TimeoutError';
      throw new SaasError(
        timedOut ? 'timeout' : 'network',
        null,
        null,
        `${label}: ${timedOut ? `no answer within ${timeoutMs} ms` : 'the request failed'}`,
        { cause: err },
      );
    }
    if (!res.ok) {
      throw new SaasError('http', res.status, parseProblem(text), `${label}: HTTP ${res.status}`);
    }
    if (res.status === 204 || text === '') return undefined;
    try {
      return JSON.parse(text);
    } catch {
      throw new SaasError('invalid_response', res.status, null, `${label}: the body is not JSON`);
    }
  }

  const invalid = (method: string, route: string, status = 200) =>
    new SaasError(
      'invalid_response',
      status,
      null,
      `SaaS ${method} ${route}: the body does not match the S1 API`,
    );

  async function liveStream(method: string, route: string, path: string, body?: unknown) {
    const out = await request(method, route, path, body);
    if (!isLiveStream(out)) throw invalid(method, route);
    return out;
  }

  const seg = encodeURIComponent;
  const action = (name: string) => (id: string) =>
    liveStream('POST', `/live-streams/{id}/${name}`, `/live-streams/${seg(id)}/${name}`);

  return {
    createLiveStream: (input: CreateLiveStreamInput) =>
      liveStream('POST', '/live-streams', '/live-streams', input),
    getLiveStream: (id) => liveStream('GET', '/live-streams/{id}', `/live-streams/${seg(id)}`),
    setRenditions: (id: string, renditions: Renditions) =>
      liveStream('PATCH', '/live-streams/{id}', `/live-streams/${seg(id)}`, { renditions }),
    async deleteLiveStream(id) {
      await request('DELETE', '/live-streams/{id}', `/live-streams/${seg(id)}`);
    },
    resetStreamKey: action('reset-stream-key'),
    enable: action('enable'),
    disable: action('disable'),
    terminate: action('terminate'),
    async listBroadcasts(params: ListBroadcastsParams = {}) {
      const query = new URLSearchParams();
      if (params.liveStreamId) query.set('live_stream_id', params.liveStreamId);
      if (params.status) query.set('status', params.status);
      if (params.limit !== undefined) query.set('limit', String(params.limit));
      if (params.cursor) query.set('cursor', params.cursor);
      const qs = query.size > 0 ? `?${query.toString()}` : '';
      const out = await request('GET', '/broadcasts', `/broadcasts${qs}`);
      if (!isPage(out)) throw invalid('GET', '/broadcasts');
      return out;
    },
    async getBroadcast(id) {
      const out = await request('GET', '/broadcasts/{id}', `/broadcasts/${seg(id)}`);
      if (!isBroadcast(out)) throw invalid('GET', '/broadcasts/{id}');
      return out;
    },
  };
}
