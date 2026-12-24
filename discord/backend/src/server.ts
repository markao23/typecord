import { buildApp } from "./app.js";
import { env } from "./env.js";
import { closeDatabasePool } from "./lib/mysql.js";

/** Tempo máximo para drenar conexões; depois disso o processo sai mesmo assim. */
const SHUTDOWN_TIMEOUT_MS = 10_000;

const app = buildApp();
let shuttingDown = false;

/**
 * Graceful shutdown: o Render manda SIGTERM antes de trocar o container no deploy.
 * Para de aceitar conexões, termina as requisições em andamento, desconecta os
 * sockets (hook preClose do app.ts) e fecha o pool do MySQL.
 */
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  app.log.info(`Recebido ${signal}. Encerrando servidor e conexões...`);

  const forceExit = setTimeout(() => {
    app.log.error(`Encerramento passou de ${SHUTDOWN_TIMEOUT_MS} ms; saindo à força.`);
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  try {
    await app.close();
    await closeDatabasePool();
    process.exit(0);
  } catch (err) {
    app.log.error(err, "Erro ao encerrar");
    process.exit(1);
  }
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

try {
  await app.listen({ port: env.PORT, host: env.HOST });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
