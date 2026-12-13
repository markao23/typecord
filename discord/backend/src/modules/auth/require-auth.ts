import type { FastifyReply, FastifyRequest } from "fastify";
import type { AuthService, User } from "./auth.service.js";

declare module "fastify" {
  interface FastifyRequest {
    /** Preenchido pelo `requireAuth`; `null` em rotas públicas. */
    user: User | null;
  }
}

export function bearerToken(request: FastifyRequest): string | null {
  const header = request.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  return header.slice("Bearer ".length).trim() || null;
}

/** preHandler que exige `Authorization: Bearer <token>` válido. */
export function requireAuth(auth: AuthService) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const token = bearerToken(request);
    const user = token ? await auth.resolveToken(token) : null;

    if (!user) {
      return reply.code(401).send({ message: "Não autenticado." });
    }
    request.user = user;
  };
}
