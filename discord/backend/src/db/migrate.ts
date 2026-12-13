import { closeDatabasePool, db } from "../lib/mysql.js";
import { schema } from "./schema.js";

try {
  for (const statement of schema) {
    await db.query(statement);
  }
  console.log(`[db] ${schema.length} comando(s) aplicados.`);
} catch (err) {
  console.error("[db] Falha ao aplicar o schema:", err);
  process.exitCode = 1;
} finally {
  await closeDatabasePool();
}
