import Fastify, { type FastifyError } from "fastify";
import cors from "@fastify/cors";
import { env } from "./env.js";
import { db } from "./lib/mysql.js";
import { healthRoute } from "./routes/health.js";
import { AuthService } from "./modules/auth/auth.service.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { QrLoginService } from "./modules/qr-login/qr-login.service.js";
import { qrLoginRoutes } from "./modules/qr-login/qr-login.routes.js";
import {
  emitQrLoginEvent,
  registerQrLoginSocket,
} from "./modules/qr-login/qr-login.socket.js";
import { MySqlUserRepository } from "./modules/users/mysql-user.repository.js";
import type { UserRepository } from "./modules/users/user.repository.js";
import type { ChatRepository } from "./modules/chat/chat.repository.js";
import { MySqlChatRepository } from "./modules/chat/mysql-chat.repository.js";
import { ChatService } from "./modules/chat/chat.service.js";
import { chatRoutes } from "./modules/chat/chat.routes.js";
import { emitChatEvent } from "./modules/chat/chat.socket.js";
import { createSocketServer, registerSocketAuth } from "./realtime/socket.js";
import { registerDocs } from "./docs/openapi.js";

export interface BuildAppOptions {
  logger?: boolean;
  /** Validade das sessões de QR (útil nos testes). */
  qrSessionTtlMs?: number;
  /** Padrão: MySQL. Os testes passam uma implementação em memória. */
  users?: UserRepository;
  /** Padrão: MySQL. Os testes passam uma implementação em memória. */
  chat?: ChatRepository;
  /** Padrão: ping no MySQL. */
  checkDatabase?: () => Promise<boolean>;
  /** Swagger em /api/docs. Padrão: `API_DOCS`, ou ligado fora de produção. */
  docs?: boolean;
}

/** 
 * implementação do capturador de logs 
 */
function buildLoggerConfig(explicitLogger?: boolean) {
  if (explicitLogger !== undefined) return explicitLogger;

  const axiomToken = process.env.AXIOM_TOKEN;
  const axiomDataset = process.env.AXIOM_DATASET;

  if (axiomToken && axiomDataset) {
    return {
      level: "info",
      transport: {
        targets: [
          {
            target: "@axiomhq/pino",
            options: {
              dataset: axiomDataset,
              token: axiomToken
            },
            level: "info",
          },
          {
            target: "pino/file",
            options: { destination: 1 },
            level: "info",
          }
        ]
      }
    }
  }
  return env.NODE_ENV === 'development';
}

export function buildApp(options: BuildAppOptions = {}) {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL || 'info',
      transport: 
        process.env.AXIOM_TOKEN && process.env.AXIOM_DATASET
          ? {
            targets: [
              {
                target: '@axiomhq/pino',
                options: {
                  dataset: process.env.AXIOM_DATASET,
                  token: process.env.AXIOM_TOKEN
                },
              },
              {
                target: 'pino/file',
                options: { destination: 1 },
              },
            ]
          } 
          : undefined,
      serializers: {
        req(request) {
          return {
            method: request.method,
            url: request.url,
            hostname: request.hostname,
            remoteAddress: request.ip,
            origin: request.headers.origin,
          };
        },
        res(res) {
            return {
              statusCode: res.statusCode
            }
        },
      }
    },
  });

  app.register(cors, {
    origin: env.FRONTEND_URL,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: true,
  });

  // Os `schema` das rotas são só documentação (Swagger). A validação continua nos
  // schemas zod dentro de cada rota, com as mensagens de erro em português, e as
  // respostas saem como o handler mandou (o teste de contrato confere com a doc).
  app.setValidatorCompiler(() => () => true);
  app.setSerializerCompiler(() => (data) => JSON.stringify(data));

  const docsEnabled =
    options.docs ?? (env.API_DOCS ? env.API_DOCS === "true" : env.NODE_ENV !== "production");
  if (docsEnabled) registerDocs(app);

  // Erros inesperados (ex.: banco fora do ar) não expõem detalhes ao cliente.
  app.setErrorHandler<FastifyError>((error, request, reply) => {
    if (error.statusCode && error.statusCode < 500) return reply.send(error);
    request.log.error(error);
    return reply.code(500).send({ message: "Erro interno do servidor." });
  });

  // O Socket.IO compartilha o servidor HTTP do Fastify (mesma porta).
  const io = createSocketServer(app.server, env.FRONTEND_URL);
  const auth = new AuthService(options.users ?? new MySqlUserRepository(db));
  const qrLogin = new QrLoginService({
    auth,
    emit: (sessionId, event) => emitQrLoginEvent(io, sessionId, event),
    ttlMs: options.qrSessionTtlMs,
  });
  registerQrLoginSocket(io, qrLogin);
  registerSocketAuth(io, (token) => auth.resolveToken(token));

  const chat = new ChatService({
    repository: options.chat ?? new MySqlChatRepository(db),
    emit: (event) => emitChatEvent(io, event),
  });

  app.decorateRequest("user", null);

  // Todas as rotas HTTP ficam sob /api (o Socket.IO continua em /socket.io).
  app.register(
    async (api) => {
      api.register(healthRoute, { checkDatabase: options.checkDatabase });
      api.register(authRoutes, { auth });
      api.register(qrLoginRoutes, { auth, qrLogin, frontendUrl: env.FRONTEND_URL });
      api.register(chatRoutes, { auth, chat });
    },
    { prefix: "/api" },
  );

  app.setNotFoundHandler((request, reply) => {
    request.log.warn(
      {
        event: "route_not_found",
        methods: request.method,
        url: request.url,
        query: request.query,
        origin: request.headers.origin,
      },
      `Rota não encontrada ${request.method} ${request.url}`,
    );

    return reply.status(404).send({
      error: "Not Found",
      message: `A rota ${request.method} ${request.url} não existe nesta api`,
    })
  });

  app.addHook("preClose", async () => {
    qrLogin.dispose();
    io.disconnectSockets(true);
    io.engine.close();
  });

  return app;
}
