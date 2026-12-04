import { buildFakeSaas } from './app.js';

const port = Number(process.env.PORT ?? 4020);
const host = process.env.HOST ?? '127.0.0.1';
// Fake value, documented in the README. Never a real SaaS key.
const apiKey = process.env.FAKE_API_KEY ?? 'nxs_fake_not-a-real-key-for-local-development-only';
const publicBaseUrl = process.env.FAKE_PUBLIC_BASE_URL ?? 'http://localhost:4020';

const app = buildFakeSaas({ apiKey, publicBaseUrl, logger: true });
await app.listen({ port, host });
