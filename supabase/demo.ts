import postgres from 'postgres';
import { readFile } from 'node:fs/promises';

const dbUrl = new URL(
  process.env.DEMO_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:56322/postgres',
);
if (
  process.env.APP_ENV === 'production' ||
  !['localhost', '127.0.0.1'].includes(dbUrl.hostname) ||
  dbUrl.port !== '56322'
) {
  throw new Error('Seed fictional data only in the local eiscms-v1 database on port 56322.');
}
const sql = postgres(dbUrl.toString(), { max: 1, onnotice: () => undefined });
const catalogOnly = process.argv.includes('--catalog-only');
try {
  await sql.begin(async (tx) => {
    if (!catalogOnly) await tx.unsafe(await readFile(new URL('./demo.sql', import.meta.url), 'utf8'));
    await tx.unsafe(await readFile(new URL('./deped-catalog.sql', import.meta.url), 'utf8'));
  });
  console.log(
    catalogOnly
      ? 'DepEd-referenced drafts are available in the local administrator catalog.'
      : 'Fictional workspace created. Sign in as math@eiscms.test or admin@eiscms.test.',
  );
} finally {
  await sql.end();
}
