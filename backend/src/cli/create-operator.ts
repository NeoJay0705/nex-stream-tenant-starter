import { parseArgs } from 'node:util';
import { loadConfig, ConfigError } from '../config.js';
import { createDb, migrateToLatest } from '../db/index.js';
import { loadDotEnv } from '../env.js';
import { createOperator, OperatorExistsError } from '../operators.js';

const USAGE =
  'Usage: pnpm --filter backend create-operator --email <email> --display-name <name>\n' +
  'The password is read from standard input (one line).';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks)
    .toString('utf8')
    .replace(/\r?\n$/, '');
}

async function main(): Promise<number> {
  const { values } = parseArgs({
    options: { email: { type: 'string' }, 'display-name': { type: 'string' } },
    allowPositionals: false,
  });
  const email = values.email?.trim() ?? '';
  const displayName = values['display-name']?.trim() ?? '';
  if (!EMAIL_RE.test(email) || displayName.length < 1 || displayName.length > 50) {
    console.error(`Need a valid --email and a --display-name of 1 to 50 characters.\n${USAGE}`);
    return 2;
  }
  if (process.stdin.isTTY) console.error('Password (one line, then Enter):');
  const password = await readStdin();
  if (password.length < 8) {
    console.error('The password must have at least 8 characters.');
    return 2;
  }

  loadDotEnv();
  const config = loadConfig();
  const db = createDb(config.databaseUrl);
  try {
    await migrateToLatest(db);
    await createOperator(db, { email, displayName, password }, { scryptN: config.scryptN });
    console.log(`Operator ${email.toLowerCase()} created.`);
    return 0;
  } catch (err) {
    if (err instanceof OperatorExistsError) {
      console.error(err.message);
      return 1;
    }
    throw err;
  } finally {
    await db.destroy();
  }
}

main()
  .then((code) => process.exit(code))
  .catch((err: unknown) => {
    console.error(err instanceof ConfigError ? err.message : err);
    process.exit(1);
  });
