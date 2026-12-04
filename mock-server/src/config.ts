import { fileURLToPath } from 'node:url';
import { createClock, type Clock } from './clock.js';

export interface Config {
  port: number;
  host: string;
  webOrigin: string;
  cookieSecure: boolean;
  failChannelCreate: boolean;
  drift: boolean;
  /** Overrides the live `playback_url` when set (and turns `rewind` off). */
  hlsUrl: string | null;
  /** Delay (real time) between email verification and channel creation. */
  channelCreateDelayMs: number;
  /** Real-time limit for the first `auth` frame of a chat socket. */
  chatAuthTimeoutMs: number;
  clock: Clock;
  openapiPath: string;
  chatSchemaPath: string;
  hlsDir: string;
}

export function configFromEnv(env: NodeJS.ProcessEnv = process.env): Config {
  const port = Number(env.PORT ?? 4010);
  return {
    port: Number.isInteger(port) && port >= 0 && port < 65536 ? port : 4010,
    host: '0.0.0.0',
    webOrigin: (env.WEB_ORIGIN ?? 'http://localhost:5173').replace(/\/+$/, ''),
    cookieSecure: env.COOKIE_SECURE === '1',
    failChannelCreate: env.MOCK_FAIL_CHANNEL_CREATE === '1',
    drift: env.MOCK_DRIFT !== '0',
    hlsUrl: env.MOCK_HLS_URL ? env.MOCK_HLS_URL : null,
    channelCreateDelayMs: 2000,
    chatAuthTimeoutMs: 10_000,
    clock: createClock(),
    openapiPath: fileURLToPath(new URL('../../api/openapi.yaml', import.meta.url)),
    chatSchemaPath: fileURLToPath(new URL('../../api/chat-protocol.schema.json', import.meta.url)),
    hlsDir: fileURLToPath(new URL('../media/hls', import.meta.url)),
  };
}
