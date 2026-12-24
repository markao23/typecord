import type { FastifyInstance } from 'fastify';
import { checkDatabaseConnection } from "../lib/mysql.js";

interface HealthRoutesProps {
  checkDatabase?: () => Promise<boolean>;
};

export async function healthRoute(
  app: FastifyInstance,
  { checkDatabase = checkDatabaseConnection } : HealthRoutesProps = {},
) {
  app.get("/health", async (_request, reply) => {
    const dbOk = await checkDatabase();
    const status = dbOk ? 200 : 503;

    return reply.status(status).send({
      status,
      service: {
        database: dbOk ? "up" : "down",
      },
      uptime: process.uptime,
      timestamp: new Date().toISOString(),
    });
  });
}