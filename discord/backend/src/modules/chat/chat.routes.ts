import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import type { AuthService } from "../auth/auth.service.js";
import { requireAuth } from "../auth/require-auth.js";
import type { ChatService } from "./chat.service.js";

export const MESSAGE_MAX_LENGTH = 2000;
const HISTORY_DEFAULT = 50;
const HISTORY_MAX = 100;

/** Como no Discord: minúsculas, espaços viram hífen. */
const channelBody = z.object({
  name: z
    .string()
    .trim()
    .toLowerCase()
    .transform((name) => name.replace(/\s+/g, "-"))
    .pipe(
      z
        .string()
        .min(1, "Informe o nome do canal.")
        .max(32, "Máximo de 32 caracteres.")
        .regex(/^[a-z0-9_-]+$/, "Use apenas letras, números, - e _."),
    ),
});

const channelParams = z.object({ id: z.uuid() });

const historyQuery = z.object({
  before: z.string().regex(/^\d+$/).optional(),
  limit: z.coerce.number().int().min(1).max(HISTORY_MAX).default(HISTORY_DEFAULT),
});

const messageBody = z.object({
  content: z
    .string()
    .trim()
    .min(1, "A mensagem está vazia.")
    .max(MESSAGE_MAX_LENGTH, `Máximo de ${MESSAGE_MAX_LENGTH} caracteres.`),
});

const CHANNEL_NOT_FOUND = { message: "Canal não encontrado." };

export const chatRoutes: FastifyPluginAsync<{ auth: AuthService; chat: ChatService }> = async (
  app,
  { auth, chat },
) => {
  app.addHook("preHandler", requireAuth(auth));

  app.get("/chat/channels", async () => ({ channels: await chat.listChannels() }));

  app.post("/chat/channels", async (request, reply) => {
    const body = channelBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({
        message: "Nome de canal inválido.",
        errors: z.flattenError(body.error).fieldErrors,
      });
    }

    const result = await chat.createChannel(body.data.name);
    if (!result.ok) {
      return reply.code(409).send({ message: "Já existe um canal com esse nome." });
    }
    return reply.code(201).send({ channel: result.channel });
  });

  app.get("/chat/channels/:id/messages", async (request, reply) => {
    const params = channelParams.safeParse(request.params);
    const query = historyQuery.safeParse(request.query);
    if (!params.success) return reply.code(404).send(CHANNEL_NOT_FOUND);
    if (!query.success) return reply.code(400).send({ message: "Parâmetros inválidos." });

    const messages = await chat.history(params.data.id, query.data);
    if (!messages) return reply.code(404).send(CHANNEL_NOT_FOUND);
    return { messages };
  });

  app.post("/chat/channels/:id/messages", async (request, reply) => {
    const params = channelParams.safeParse(request.params);
    if (!params.success) return reply.code(404).send(CHANNEL_NOT_FOUND);

    const body = messageBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({
        message: body.error.issues[0]?.message ?? "Mensagem inválida.",
      });
    }

    const message = await chat.sendMessage(request.user!, params.data.id, body.data.content);
    if (!message) return reply.code(404).send(CHANNEL_NOT_FOUND);
    return reply.code(201).send({ message });
  });
};
