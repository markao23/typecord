import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import {
  BEARER,
  TAGS,
  errorSchema,
  fieldErrorSchema,
  fromZod,
  sessionSchema,
  unauthorized,
  userSchema,
} from "../../docs/openapi.js";
import type { AuthService } from "./auth.service.js";
import { bearerToken, requireAuth } from "./require-auth.js";

const PASSWORD_MAX = 128;

const loginBody = z.object({
  email: z.string().trim().min(1),
  password: z.string().min(1).max(PASSWORD_MAX),
});

const registerBody = z.object({
  username: z
    .string()
    .trim()
    .min(2, "Mínimo de 2 caracteres.")
    .max(32, "Máximo de 32 caracteres.")
    .regex(/^[a-zA-Z0-9_.]+$/, "Use apenas letras, números, _ e ."),
  email: z.string().trim().pipe(z.email("E-mail inválido.").max(255)),
  password: z
    .string()
    .min(8, "A senha precisa ter pelo menos 8 caracteres.")
    .max(PASSWORD_MAX, `Máximo de ${PASSWORD_MAX} caracteres.`),
});

const TAKEN_MESSAGES = {
  email_taken: { field: "email", message: "Este e-mail já está cadastrado." },
  username_taken: { field: "username", message: "Este nome de usuário já está em uso." },
} as const;

const EXAMPLE_USER = { username: "joao", email: "joao@exemplo.com", password: "senha-forte-123" };

export const authRoutes: FastifyPluginAsync<{ auth: AuthService }> = async (
  app,
  { auth },
) => {
  app.post("/auth/register", {
    schema: {
      tags: [TAGS.auth],
      summary: "Criar conta",
      description: "Cadastra o usuário e já devolve um token, como no Discord.",
      body: fromZod(registerBody, EXAMPLE_USER),
      response: {
        201: sessionSchema,
        400: { ...fieldErrorSchema, description: "Campos inválidos (veja `errors`)." },
        409: { ...fieldErrorSchema, description: "E-mail ou nome de usuário já em uso." },
      },
    },
  }, async (request, reply) => {
    const body = registerBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({
        message: "Dados inválidos.",
        errors: z.flattenError(body.error).fieldErrors,
      });
    }

    const result = await auth.register(body.data);
    if (!result.ok) {
      const { field, message } = TAKEN_MESSAGES[result.error];
      return reply.code(409).send({ message, errors: { [field]: [message] } });
    }

    // Cadastro já entra na conta, como no Discord.
    return reply
      .code(201)
      .send({ token: auth.issueToken(result.user.id), user: result.user });
  });

  app.post("/auth/login", {
    schema: {
      tags: [TAGS.auth],
      summary: "Entrar com e-mail e senha",
      body: fromZod(loginBody, { email: EXAMPLE_USER.email, password: EXAMPLE_USER.password }),
      response: {
        200: sessionSchema,
        400: { ...errorSchema, description: "Faltou e-mail ou senha." },
        401: { ...errorSchema, description: "E-mail ou senha errados." },
      },
    },
  }, async (request, reply) => {
    const body = loginBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ message: "Informe e-mail e senha." });
    }

    const user = await auth.verifyCredentials(body.data.email, body.data.password);
    if (!user) {
      return reply.code(401).send({ message: "Login ou senha inválidos." });
    }

    return { token: auth.issueToken(user.id), user };
  });

  app.get("/auth/me", {
    preHandler: requireAuth(auth),
    schema: {
      tags: [TAGS.auth],
      summary: "Usuário logado",
      description: "Usado para restaurar a sessão salva no navegador.",
      security: BEARER,
      response: {
        200: { type: "object", required: ["user"], properties: { user: userSchema } },
        401: unauthorized,
      },
    },
  }, async (request) => {
    return { user: request.user };
  });

  app.post("/auth/logout", {
    preHandler: requireAuth(auth),
    schema: {
      tags: [TAGS.auth],
      summary: "Sair",
      description: "Invalida o token usado na chamada.",
      security: BEARER,
      response: {
        204: { type: "null", description: "Token invalidado." },
        401: unauthorized,
      },
    },
  }, async (request, reply) => {
    auth.revokeToken(bearerToken(request)!);
    return reply.code(204).send();
  });
};
