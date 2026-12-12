import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import type { AuthService } from "./auth.service.js";
import { bearerToken, requireAuth } from "./require-auth.js";

const loginBody = z.object({
  email: z.string().trim().min(1),
  password: z.string().min(1),
});

export const authRoutes: FastifyPluginAsync<{ auth: AuthService }> = async (
  app,
  { auth },
) => {
  app.post("/auth/login", async (request, reply) => {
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

  app.get("/auth/me", { preHandler: requireAuth(auth) }, async (request) => {
    return { user: request.user };
  });

  app.post("/auth/logout", { preHandler: requireAuth(auth) }, async (request, reply) => {
    auth.revokeToken(bearerToken(request)!);
    return reply.code(204).send();
  });
};
