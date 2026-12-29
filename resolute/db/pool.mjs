import { Pool } from "pg";
import process from "node:process";

let pool;

export function getDatabasePool() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL must be set to connect to the Resolute database.");
  }

  if (!pool) {
    const isHeroku = Boolean(process.env.DYNO);
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ...(isHeroku ? { ssl: { rejectUnauthorized: false } } : {}),
    });
  }

  return pool;
}

export async function closeDatabasePool() {
  if (!pool) {
    return;
  }

  const currentPool = pool;
  pool = undefined;
  await currentPool.end();
}
