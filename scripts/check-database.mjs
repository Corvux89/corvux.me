import { closeDatabasePool, getDatabasePool } from "../resolute/db/pool.mjs";

try {
  await getDatabasePool().query("SELECT 1");
  console.log("[db:check] database connection successful");
} catch (error) {
  console.error("[db:check] database connection failed", error);
  process.exitCode = 1;
} finally {
  await closeDatabasePool();
}
