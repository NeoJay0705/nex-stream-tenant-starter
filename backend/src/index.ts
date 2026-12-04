import { buildApp } from './app.js';
import { ConfigError, loadConfig } from './config.js';
import { createDb, migrateToLatest } from './db/index.js';
import { loadDotEnv } from './env.js';
import { loggerOptions } from './logging.js';
import { createSmtpMailer } from './mailer.js';

async function main(): Promise<void> {
  loadDotEnv();
  const config = loadConfig();
  const db = createDb(config.databaseUrl);
  const mailer = createSmtpMailer(config.smtpUrl, config.mailFrom);
  const { app } = await buildApp(
    { config, db, clock: Date.now, mailer },
    { logger: loggerOptions(config.logLevel) },
  );

  const applied = await migrateToLatest(db);
  if (applied.length > 0) app.log.info({ migrations: applied }, 'database migrated');

  const shutdown = async (signal: string): Promise<void> => {
    app.log.info({ signal }, 'shutting down');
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
