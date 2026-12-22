import type { FastifyInstance } from "fastify";
import { checkDatabaseConnection } from "../lib/mysql.js"

interface HealthRoutesOptions {
  /** Checagem do banco; os testes trocam por uma que não precisa de MySQL. */
  checkDatabase?: () => Promise<boolean>;
}

export async function healthRoutes(
  app: FastifyInstance,
  { checkDatabase = checkDatabaseConnection }: HealthRoutesOptions = {},
) {
  app.get("/api/health", async (_request, reply) => {
    const dbOk = await checkDatabase();
    const status = dbOk ? 200 : 503;

    return reply.status(status).send({
      status,
      services: {
        database: dbOk ? "up" : "down",
      },
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  });
}