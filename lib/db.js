// Postgres access through Neon's serverless driver (works with Vercel Postgres / Neon).
// Connection string comes from the DATABASE_URL (or POSTGRES_URL) environment variable.
import { neon } from '@neondatabase/serverless';
import { SCHEMA } from './schema.js';

let client;
let ready;

function getClient() {
  if (!client) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw Object.assign(new Error('DATABASE_URL is not configured.'), { status: 500 });
    client = neon(url);
  }
  return client;
}

async function migrate() {
  const sql = getClient();
  for (const stmt of SCHEMA) {
    try {
      await sql.query(stmt);
    } catch (e) {
      // Two cold starts creating the same table at once can race; retry once.
      await sql.query(stmt);
    }
  }
}

/** Run a parameterised query; creates the tables on first use. */
export async function q(text, params = []) {
  if (!ready) {
    ready = migrate().catch((e) => {
      ready = null;
      throw e;
    });
  }
  await ready;
  const c = getClient();
  // neon() >= 0.10 exposes .query(text, params); older versions are called as a plain function.
  return typeof c.query === 'function' ? c.query(text, params) : c(text, params);
}
