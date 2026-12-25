import { closeDatabasePool, db } from "../lib/mysql.js";
import { schema } from "./schema.js";

const host = process.env.DB_HOST ?? "desconhecido";
const dbName = process.env.DB_NAME ?? "desconhecido";

console.log(`[db] Aplicando schema em ${host} (banco: ${dbName})...`);

try {
  for (const statement of schema) {
    await db.query(statement);
  }
  console.log(`[db] ${schema.length} comando(s) aplicados com sucesso em ${dbName}.`);
} catch (err) {
  console.error("[db] Falha ao aplicar o schema:", err);
  process.exitCode = 1;
} finally {
  await closeDatabasePool();
}