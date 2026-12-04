import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Loads `backend/.env` when it exists; variables already in the environment win. */
export function loadDotEnv(): void {
  const path = fileURLToPath(new URL('../.env', import.meta.url));
  if (existsSync(path)) process.loadEnvFile(path);
}
