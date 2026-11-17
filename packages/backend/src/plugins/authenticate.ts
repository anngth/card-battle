import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (
      request: FastifyRequest,
      reply: FastifyReply,
    ) => Promise<void>;
  }
}

/**
 * Registers `fastify.authenticate`, a preHandler that only accepts access
 * tokens. Missing/invalid/expired tokens and refresh tokens yield 401
 * (previously a thrown error inside route try/catch produced a 500).
 */
export function registerAuthenticate(fastify: FastifyInstance): void {
  fastify.decorate(
    "authenticate",
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        await request.jwtVerify();
        const payload = request.user as { type?: string };
        if (payload.type !== "access") throw new Error("not an access token");
      } catch {
        return reply.code(401).send({ error: "Unauthorized" });
      }
    },
  );
}
