import { buildApp } from './app.js';
import { configFromEnv } from './config.js';

const config = configFromEnv();
const { app } = await buildApp({
  config,
  logger: { level: process.env.LOG_LEVEL ?? 'info' },
});

const stop = () => {
  void app.close().then(() => process.exit(0));
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

await app.listen({ port: config.port, host: config.host });
