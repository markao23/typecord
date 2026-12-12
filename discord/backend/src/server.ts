import { buildApp } from "./app.js";
import { env } from "./env.js";
import { closeDatabasePool } from "./lib/mysql.js";

const app = buildApp();

async function shutdown(siginal: string) {
  app.log.info(`Recebendo ${siginal}. Encerrado servidor e conecxões...`);
  await app.close();
  await closeDatabasePool();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

try {
  await app.listen({ port: env.PORT, host: env.HOST });
  console.log(`HTTP server running on http://${env.HOST}:${env.PORT}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}