import type { FastifyPluginAsync, FastifyReply } from "fastify";
import { z } from "zod";
import type { AuthService } from "../auth/auth.service.js";
import { requireAuth } from "../auth/require-auth.js";
import { BEARER, TAGS, errorSchema, unauthorized } from "../../docs/openapi.js";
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
  app.post("/auth/qr", {
    schema: {
      tags: [TAGS.qr],
      summary: "Criar código QR (tela de login)",
      description:
        "A tela de login mostra `url` como QR e escuta a sessão pelo Socket.IO " +
        "(`qr:subscribe` com `id` e `secret`). Vale por 2 minutos.",
      response: {
        201: {
          type: "object",
          required: ["id", "secret", "expiresAt", "url"],
          properties: {
            id: { type: "string", format: "uuid" },
            secret: { type: "string", description: "Só a tela de login conhece." },
            expiresAt: { type: "number", description: "Timestamp em milissegundos." },
            url: { type: "string", description: "Endereço codificado no QR." },
          },
        },
      },
    },
  }, async (_request, reply) => {
    const session = qrLogin.create();
    const url = new URL("/", frontendUrl);
    url.searchParams.set(QR_URL_PARAM, session.id);

    return reply.code(201).send({ ...session, url: url.toString() });
  });

  /** Dispositivo autenticado (app móvel): lê o QR, depois aprova ou recusa. */
  const ACTIONS = {
    scan: {
      summary: "Escanear código QR",
      description: "A tela de login passa a mostrar \"Confira seu celular!\".",
    },
    approve: {
      summary: "Aprovar login por QR",
      description: "A tela de login recebe um token (`qr:approved`). Precisa ter escaneado antes.",
    },
    deny: {
      summary: "Recusar login por QR",
      description: "A tela de login recebe `qr:denied`. Precisa ter escaneado antes.",
    },
  } as const;

  for (const action of ["scan", "approve", "deny"] as const) {
    const schema = {
      tags: [TAGS.qr],
      ...ACTIONS[action],
      security: BEARER,
      params: {
        type: "object",
        required: ["id"],
        properties: { id: { type: "string", format: "uuid", description: "`id` da sessão de QR" } },
      },
      response: {
        204: { type: "null", description: "Feito." },
        401: unauthorized,
        404: { ...errorSchema, description: "Código QR inválido ou expirado." },
        409: { ...errorSchema, description: "Etapa fora de ordem ou outro usuário." },
      },
    };

    app.post(`/auth/qr/:id/${action}`, { preHandler: requireAuth(auth), schema }, async (request, reply) => {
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
