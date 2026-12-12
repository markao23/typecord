import type { FastifyPluginAsync, FastifyReply } from "fastify";
import { z } from "zod";
import type { AuthService } from "../auth/auth.service.js";
import { requireAuth } from "../auth/require-auth.js";
import type { QrActionResult, QrLoginService } from "./qr-login.service.js";

export const QR_URL_PARAM = "qr";

const sessionParams = z.object({ id: z.uuid() });

interface QrLoginRoutesOptions {
  auth: AuthService;
  qrLogin: QrLoginService;
  /** Base da URL codificada no QR (a página que o dispositivo abre). */
  frontendUrl: string;
}

export const qrLoginRoutes: FastifyPluginAsync<QrLoginRoutesOptions> = async (
  app,
  { auth, qrLogin, frontendUrl },
) => {
  /** Tela de login: cria uma sessão. Os eventos chegam pelo Socket.IO (`qr:subscribe`). */
  app.post("/auth/qr", async (_request, reply) => {
    const session = qrLogin.create();
    const url = new URL("/", frontendUrl);
    url.searchParams.set(QR_URL_PARAM, session.id);

    return reply.code(201).send({ ...session, url: url.toString() });
  });

  /** Dispositivo autenticado (app móvel): lê o QR, depois aprova ou recusa. */
  const authenticated = { preHandler: requireAuth(auth) };

  for (const action of ["scan", "approve", "deny"] as const) {
    app.post(`/auth/qr/:id/${action}`, authenticated, async (request, reply) => {
      const params = sessionParams.safeParse(request.params);
      if (!params.success) return sendResult(reply, { ok: false, error: "not_found" });

      return sendResult(reply, qrLogin[action](params.data.id, request.user!));
    });
  }
};

function sendResult(reply: FastifyReply, result: QrActionResult) {
  if (result.ok) return reply.code(204).send();

  return result.error === "not_found"
    ? reply.code(404).send({ message: "Código QR inválido ou expirado." })
    : reply.code(409).send({ message: "Este código QR não pode ser usado aqui." });
}
