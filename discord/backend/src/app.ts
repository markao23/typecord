import Fastify from "fastify";
import cors from "@fastify/cors";
import { env } from "./env.js";
import { healthRoutes } from "./routes/health.js";
import { AuthService } from "./modules/auth/auth.service.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { QrLoginService } from "./modules/qr-login/qr-login.service.js";
import { qrLoginRoutes } from "./modules/qr-login/qr-login.routes.js";
import {
  emitQrLoginEvent,
  registerQrLoginSocket,
} from "./modules/qr-login/qr-login.socket.js";
import { createSocketServer } from "./realtime/socket.js";

/** Conta criada fora de produção, a mesma que o mock do frontend usa. */
export const DEV_USER = {
  username: "admin",
  email: "admin@discord.com",
  password: "123456",
};

export interface BuildAppOptions {
  logger?: boolean;
  /** Validade das sessões de QR (útil nos testes). */
  qrSessionTtlMs?: number;
}

export function buildApp(options: BuildAppOptions = {}) {
  const app = Fastify({
    logger: options.logger ?? env.NODE_ENV === "development",
  });

  app.register(cors, {
    origin: env.FRONTEND_URL,
    credentials: true,
  });

  // O Socket.IO compartilha o servidor HTTP do Fastify (mesma porta).
  const io = createSocketServer(app.server, env.FRONTEND_URL);
  const auth = new AuthService();
  const qrLogin = new QrLoginService({
    auth,
    emit: (sessionId, event) => emitQrLoginEvent(io, sessionId, event),
    ttlMs: options.qrSessionTtlMs,
  });
  registerQrLoginSocket(io, qrLogin);

  if (env.NODE_ENV !== "production") {
    app.register(async () => {
      await auth.createUser(DEV_USER);
    });
  }

  app.decorateRequest("user", null);
  app.register(healthRoutes);
  app.register(authRoutes, { auth });
  app.register(qrLoginRoutes, { auth, qrLogin, frontendUrl: env.FRONTEND_URL });

  app.addHook("preClose", async () => {
    qrLogin.dispose();
    io.disconnectSockets(true);
    io.engine.close();
  });

  return app;
}
