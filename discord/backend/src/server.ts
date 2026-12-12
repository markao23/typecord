import { buildApp } from "./app.js";
import { env } from "./env.js";

const app = buildApp();

try {
  await app.listen({ port: env.PORT, host: env.HOST });
  console.log(`HTTP server running on http://${env.HOST}:${env.PORT}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}