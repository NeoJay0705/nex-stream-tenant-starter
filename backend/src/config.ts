import { fileURLToPath } from 'node:url';

export interface Config {
  port: number;
  host: string;
  databaseUrl: string;
  smtpUrl: string;
  mailFrom: string;
  webOrigin: string;
  cookieSecure: boolean;
  logLevel: string;
  /** Validate every response against `api/openapi.yaml` (tests turn it on). */
  contractCheckResponses: boolean;
  /** `/v1/auth/*` requests per client IP and minute. */
  rateLimitAuthPerMinute: number;
  /** `GET /v1/channels/live` requests per client IP and minute (used from T4b). */
  rateLimitLivePerMinute: number;
  /** scrypt cost parameter N (a power of two); production 2^17, tests 2^14. */
  scryptN: number;
  /** SaaS S1 API base URL (no trailing slash) and API key (a secret: never logged). */
  saasBaseUrl: string;
  saasApiKey: string;
  /** `reconnect_window_secs` of every live stream the creation job makes (0 to 1800). */
  saasReconnectWindowSecs: number;
  openapiPath: string;
}

export class ConfigError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid configuration:\n- ${problems.join('\n- ')}`);
  }
}

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'];

/** Reads and validates the environment; throws `ConfigError` listing every problem. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const problems: string[] = [];
  const str = (name: string, fallback?: string): string => {
    const value = env[name]?.trim();
    if (value) return value;
    if (fallback !== undefined) return fallback;
    problems.push(`${name} is required`);
    return '';
  };
  const int = (name: string, fallback: number, min: number, max: number): number => {
    const raw = env[name]?.trim();
    if (!raw) return fallback;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < min || n > max) {
      problems.push(`${name} must be an integer from ${min} to ${max}`);
      return fallback;
    }
    return n;
  };
  const flag = (name: string, fallback: boolean): boolean => {
    const raw = env[name]?.trim();
    if (!raw) return fallback;
    if (raw === '1' || raw === '0') return raw === '1';
    problems.push(`${name} must be 0 or 1`);
    return fallback;
  };
  const url = (name: string, protocols: string[], fallback?: string): string => {
    const value = str(name, fallback);
    if (!value) return value;
    try {
      if (!protocols.includes(new URL(value).protocol)) throw new Error('protocol');
    } catch {
      problems.push(`${name} must be a URL starting with ${protocols.join(' or ')}`);
    }
    return value;
  };

  const scryptN = int('SCRYPT_N', 2 ** 17, 2 ** 10, 2 ** 20);
  if ((scryptN & (scryptN - 1)) !== 0) problems.push('SCRYPT_N must be a power of two');
  const logLevel = str('LOG_LEVEL', 'info');
  if (!LOG_LEVELS.includes(logLevel))
    problems.push(`LOG_LEVEL must be one of ${LOG_LEVELS.join(', ')}`);

  const config: Config = {
    port: int('PORT', 4030, 0, 65535),
    host: str('HOST', '127.0.0.1'),
    databaseUrl: url('DATABASE_URL', ['postgres:', 'postgresql:']),
    smtpUrl: url('SMTP_URL', ['smtp:', 'smtps:'], 'smtp://127.0.0.1:1025'),
    mailFrom: str('MAIL_FROM', 'Starter <no-reply@example.com>'),
    webOrigin: url('WEB_ORIGIN', ['http:', 'https:'], 'http://localhost:5173').replace(/\/+$/, ''),
    cookieSecure: flag('COOKIE_SECURE', false),
    logLevel,
    contractCheckResponses: flag('CONTRACT_CHECK_RESPONSES', false),
    rateLimitAuthPerMinute: int('RATE_LIMIT_AUTH_PER_MINUTE', 20, 1, 1_000_000),
    rateLimitLivePerMinute: int('RATE_LIMIT_LIVE_PER_MINUTE', 600, 1, 1_000_000),
    scryptN,
    saasBaseUrl: url('SAAS_BASE_URL', ['http:', 'https:']).replace(/\/+$/, ''),
    saasApiKey: str('SAAS_API_KEY'),
    saasReconnectWindowSecs: int('SAAS_RECONNECT_WINDOW_SECS', 60, 0, 1800),
    openapiPath: fileURLToPath(new URL('../../api/openapi.yaml', import.meta.url)),
  };
  if (problems.length > 0) throw new ConfigError(problems);
  return config;
}
