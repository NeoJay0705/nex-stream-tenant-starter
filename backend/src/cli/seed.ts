import { loadConfig, ConfigError } from '../config.js';
import { createDb, migrateToLatest } from '../db/index.js';
import { loadDotEnv } from '../env.js';
import { createSmtpMailer } from '../mailer.js';
import { createSaasClient } from '../saas/index.js';
import { formatSummary, runSeed } from '../seed.js';

/** Warnings and errors go to stderr; they never carry secrets (SaaS errors are logged without keys). */
const consoleLog = {
  info: () => undefined,
  warn: (...args: unknown[]) => console.error(...args),
  error: (...args: unknown[]) => console.error(...args),
};

async function main(): Promise<number> {
  // The dotenv file may set NODE_ENV, so it is read before the check.
  loadDotEnv();
  if (process.env.NODE_ENV === 'production') {
    console.error('seed is for development only: refusing to run with NODE_ENV=production.');
    return 2;
  }
  const config = loadConfig();
  const controlUrl = process.env.FAKE_SAAS_CONTROL_URL?.trim() || undefined;
  if (controlUrl) {
    try {
      if (!['http:', 'https:'].includes(new URL(controlUrl).protocol)) throw new Error('protocol');
    } catch {
      console.error('FAKE_SAAS_CONTROL_URL must be an http(s) URL.');
      return 2;
    }
  }
  const db = createDb(config.databaseUrl);
  const mailer = createSmtpMailer(config.smtpUrl, config.mailFrom);
  try {
    await migrateToLatest(db);
    const summary = await runSeed({
      config,
      db,
      saas: createSaasClient({ baseUrl: config.saasBaseUrl, apiKey: config.saasApiKey }),
      clock: Date.now,
      log: consoleLog,
      mailer,
      controlUrl,
    });
    for (const line of formatSummary(summary, controlUrl)) console.log(line);
    return summary.problems.length > 0 ? 1 : 0;
  } finally {
    await mailer.close();
    await db.destroy();
  }
}

main()
  .then((code) => process.exit(code))
  .catch((err: unknown) => {
    console.error(err instanceof ConfigError ? err.message : err);
    process.exit(1);
  });
