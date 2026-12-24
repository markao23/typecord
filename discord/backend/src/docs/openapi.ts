import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import type { FastifyInstance } from "fastify";
import { z } from "zod";

/** Página do Swagger (testar as rotas no navegador). O JSON fica em `/api/docs/json`. */
export const DOCS_PREFIX = "/api/docs";

export const TAGS = {
  health: "Saúde",
  auth: "Autenticação",
  qr: "Login por QR",
  chat: "Chat",
} as const;

/** Rotas que exigem `Authorization: Bearer <token>`. */
export const BEARER = [{ bearerAuth: [] }];

type JsonSchema = Record<string, unknown>;

/**
 * Converte o schema zod que valida a rota em JSON Schema para a documentação.
 * Assim a doc sai da mesma fonte da validação e não fica desatualizada.
 */
export function fromZod(schema: z.ZodType, example?: unknown): JsonSchema {
  const json = z.toJSONSchema(schema, {
    io: "input",
    target: "openapi-3.0",
    unrepresentable: "any",
  }) as JsonSchema;
  delete json.$schema;
  return example === undefined ? json : { ...json, example };
}

// ---- Formatos de resposta (compartilhados entre as rotas) ----

const uuid = { type: "string", format: "uuid" } as const;
const dateTime = { type: "string", format: "date-time" } as const;

export const errorSchema = {
  type: "object",
  required: ["message"],
  properties: {
    message: { type: "string", example: "Mensagem de erro em português." },
  },
} as const;

/** Erro de validação com a lista de problemas por campo (formulários). */
export const fieldErrorSchema = {
  type: "object",
  required: ["message"],
  properties: {
    message: { type: "string", example: "Dados inválidos." },
    errors: {
      type: "object",
      additionalProperties: { type: "array", items: { type: "string" } },
      example: { email: ["E-mail inválido."] },
    },
  },
} as const;

export const userSchema = {
  type: "object",
  required: ["id", "username", "email"],
  properties: {
    id: uuid,
    username: { type: "string", example: "joao" },
    email: { type: "string", format: "email", example: "joao@exemplo.com" },
  },
} as const;

export const sessionSchema = {
  type: "object",
  required: ["token", "user"],
  properties: {
    token: { type: "string", description: "Use em `Authorization: Bearer <token>`." },
    user: userSchema,
  },
} as const;

export const channelSchema = {
  type: "object",
  required: ["id", "name", "createdAt"],
  properties: {
    id: uuid,
    name: { type: "string", example: "geral" },
    createdAt: dateTime,
  },
} as const;

export const messageSchema = {
  type: "object",
  required: ["id", "channelId", "content", "createdAt", "author"],
  properties: {
    id: { type: "string", description: "Número crescente (use em `before`).", example: "42" },
    channelId: uuid,
    content: { type: "string", example: "Olá, pessoal!" },
    createdAt: dateTime,
    author: {
      type: "object",
      required: ["id", "username"],
      properties: { id: uuid, username: { type: "string", example: "joao" } },
    },
  },
} as const;

/** `401` das rotas protegidas. */
export const unauthorized = { ...errorSchema, description: "Token ausente, inválido ou expirado." };

const DESCRIPTION = `
API do typecord. Todas as rotas HTTP ficam sob \`/api\`.

**Para testar rotas com cadeado:** chame \`POST /api/auth/register\` ou \`POST /api/auth/login\`,
copie o \`token\` da resposta, clique em **Authorize** e cole o token.

### Tempo real (Socket.IO em \`/socket.io\`)
O Socket.IO não cabe no formato do Swagger; os eventos estão aqui:

| Direção | Evento | Dados |
| --- | --- | --- |
| cliente → servidor | conexão | \`auth: { token }\` (opcional; token inválido é recusado com \`unauthorized\`) |
| servidor → cliente | \`chat:message\` | mensagem nova (formato \`ChatMessage\`) |
| servidor → cliente | \`chat:channel-created\` | canal novo (formato \`Channel\`) |
| cliente → servidor | \`qr:subscribe\` | \`{ id, secret }\` de \`POST /api/auth/qr\` |
| servidor → cliente | \`qr:scanned\` / \`qr:approved\` / \`qr:denied\` / \`qr:expired\` | andamento do login por QR |
`;

/** Registra o Swagger na raiz do app, antes das rotas (para enxergar todas). */
export function registerDocs(app: FastifyInstance) {
  app.register(swagger, {
    openapi: {
      openapi: "3.0.3",
      info: { title: "typecord API", version: "1.0.0", description: DESCRIPTION },
      tags: [
        { name: TAGS.health, description: "Se a API e o banco estão no ar" },
        { name: TAGS.auth, description: "Cadastro, login e sessão" },
        { name: TAGS.qr, description: "Entrar escaneando um QR com outro dispositivo logado" },
        { name: TAGS.chat, description: "Canais e mensagens" },
      ],
      components: {
        securitySchemes: {
          bearerAuth: { type: "http", scheme: "bearer", description: "Token do login" },
        },
      },
    },
  });

  app.register(swaggerUi, {
    routePrefix: DOCS_PREFIX,
    uiConfig: { docExpansion: "list", persistAuthorization: true, tryItOutEnabled: true },
  });
}
