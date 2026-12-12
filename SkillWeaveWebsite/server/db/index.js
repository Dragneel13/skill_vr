import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { newDb } from 'pg-mem';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let pool = null;
let initialized = false;

export async function getPool() {
  if (pool) return pool;

  const useInMemory =
    process.env.USE_IN_MEMORY_DB === 'true' || !process.env.DATABASE_URL;

  if (useInMemory) {
    const mem = newDb({ autoCreateForeignKeyIndices: true });
    const adapter = mem.adapters.createPg();
    pool = new adapter.Pool();
    pool.__isInMemory = true;
  } else {
    pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
    });
  }

  return pool;
}

export async function initSchema() {
  if (initialized) return;
  const db = await getPool();
  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await db.query(schemaSql);
  initialized = true;
}

export async function query(text, params = []) {
  const db = await getPool();
  return db.query(text, params);
}

export async function resetInMemoryDb() {
  pool = null;
  initialized = false;
  await initSchema();
}
