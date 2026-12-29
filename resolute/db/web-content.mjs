import { getDatabasePool } from "./pool.mjs";

const webContentColumns = `"key", id, content`;

export async function findWebContentById(id) {
  const result = await getDatabasePool().query(
    `SELECT ${webContentColumns}
     FROM web_content
     WHERE id = $1`,
    [id]
  );

  return result.rows[0] ?? null;
}

export async function findWebContentByKey(key) {
  const result = await getDatabasePool().query(
    `SELECT ${webContentColumns}
     FROM web_content
     WHERE "key" = $1`,
    [key]
  );

  return result.rows[0] ?? null;
}

export async function listWebContent() {
  const result = await getDatabasePool().query(
    `SELECT ${webContentColumns}
     FROM web_content
     ORDER BY "key"`
  );

  return result.rows;
}
