import { buildApp } from './app.js';
import { ConfigError, loadConfig } from './config.js';
import { startCreationLoop } from './creation.js';
import { createDb, migrateToLatest } from './db/index.js';
import { loadDotEnv } from './env.js';
import { loggerOptions } from './logging.js';
import { startPollLoop } from './poller.js';
import { createSmtpMailer } from './mailer.js';
import { createSaasClient } from './saas/index.js';

async function main(): Promise<void> {
  loadDotEnv();
  const config = loadConfig();
  const db = createDb(config.databaseUrl);
  const mailer = createSmtpMailer(config.smtpUrl, config.mailFrom);
  const saas = createSaasClient({ baseUrl: config.saasBaseUrl, apiKey: config.saasApiKey });
  const { app } = await buildApp(
    { config, db, clock: Date.now, mailer, saas },
    { logger: loggerOptions(config.logLevel) },
  );

  const applied = await migrateToLatest(db);
  if (applied.length > 0) app.log.info({ migrations: applied }, 'database migrated');

  // BD10: the creation job runs every second in this process (tests call runCreationOnce).
  const creation = startCreationLoop({ config, db, saas, clock: Date.now, log: app.log });

  // BD8: the live-state poller runs every POLL_INTERVAL_MS in this process (tests call pollOnce).
  const poller = startPollLoop(
    { config, db, saas, clock: Date.now, log: app.log },
    config.pollIntervalMs,
  );

  const shutdown = async (signal: string): Promise<void> => {
    app.log.info({ signal }, 'shutting down');
    await creation.stop();
    await poller.stop();
    await app.close();
    await mailer.close();
    await db.destroy();
    process.exit(0);
  };
  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: config.port, host: config.host });
}

main().catch((err: unknown) => {
  if (err instanceof ConfigError) console.error(err.message);
  else console.error(err);
  process.exit(1);
});
