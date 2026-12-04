import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    /** Connection URI of the shared test server (admin database); test files create their own databases. */
    pgAdminUrl: string;
  }
}

let container: StartedPostgreSqlContainer | undefined;

/** One Postgres container for the whole run; each test file gets a fresh database (see helpers). */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  container = await new PostgreSqlContainer('postgres:16.4').start();
  project.provide('pgAdminUrl', container.getConnectionUri());
  return async () => {
    await container?.stop();
  };
}
