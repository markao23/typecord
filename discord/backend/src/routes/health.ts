import type { FastifyInstance } from 'fastify';
import { checkDatabaseConnection } from "../lib/mysql.js";
import { TAGS } from "../docs/openapi.js";

const healthSchema = {
  type: "object",
  required: ["status", "services", "uptime", "timestamp"],
  properties: {
    status: { type: "integer", example: 200 },
    services: {
      type: "object",
      required: ["database"],
      properties: { database: { type: "string", enum: ["up", "down"] } },
    },
    uptime: { type: "number", description: "Segundos desde que o processo subiu." },
    timestamp: { type: "string", format: "date-time" },
  },
};

interface HealthRoutesProps {
  checkDatabase?: () => Promise<boolean>;
};

export async function healthRoute(
  app: FastifyInstance,
  { checkDatabase = checkDatabaseConnection } : HealthRoutesProps = {},
) {
  app.get("/health", {
    schema: {
      tags: [TAGS.health],
      summary: "Saúde da API e do banco",
      description: "Usado pelo health check do deploy: `503` se o MySQL não responder.",
      response: {
        200: healthSchema,
        503: { ...healthSchema, description: "Banco fora do ar." },
      },
    },
  }, async (_request, reply) => {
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