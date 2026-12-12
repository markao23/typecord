import type { FastifyInstance } from "fastify";
import { checkDatabaseConnection } from "../lib/mysql.js"

export async function healthRoutes(app: FastifyInstance) {
  app.get("/health", async (_request, reply) => {
    const dbOk = await checkDatabaseConnection();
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