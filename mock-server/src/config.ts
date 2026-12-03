import { fileURLToPath } from 'node:url';
import { createClock, type Clock } from './clock.js';

export interface Config {
  port: number;
  host: string;
  webOrigin: string;
  cookieSecure: boolean;
  failChannelCreate: boolean;
  drift: boolean;
  /** Overrides the demo playback URL when set. */
  hlsUrl: string | null;
  /** Delay (real time) between email verification and channel creation. */
  channelCreateDelayMs: number;
  clock: Clock;
  openapiPath: string;
  hlsDir: string;
}

export const DEFAULT_HLS_URL = '/media/hls/live.m3u8';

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
    clock: createClock(),
    openapiPath: fileURLToPath(new URL('../../api/openapi.yaml', import.meta.url)),
    hlsDir: fileURLToPath(new URL('../media/hls', import.meta.url)),
  };
}
