import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import websocket from "@fastify/websocket";
import rateLimit from "@fastify/rate-limit";
import { config } from "./config";
import { authRoutes } from "./routes/auth";
import { cardRoutes } from "./routes/cards";
import { deckRoutes } from "./routes/decks";
import { battleRoutes } from "./routes/battles";
import { userRoutes } from "./routes/users";
import { practiceRoutes } from "./routes/practice";
import { initDatabase, sql as pgClient } from "./db/init";
import { registerAuthenticate } from "./plugins/authenticate";
import { BattleManager } from "./services/BattleManager";

const fastify = Fastify({
  // Set TRUST_PROXY=true behind nginx/load balancer so rate limits use client IPs
  trustProxy: process.env.TRUST_PROXY === "true",
  logger: {
    level: config.env === "development" ? "debug" : "info",
  },
});

// Register plugins
await fastify.register(cors, {
  origin: config.corsOrigins,
  credentials: true,
});

await fastify.register(jwt, {
  secret: config.jwtSecret,
});

registerAuthenticate(fastify);

await fastify.register(websocket);

// Rate limiting - 100 requests per minute per IP
await fastify.register(rateLimit, {
  max: 100,
  timeWindow: "1 minute",
  errorResponseBuilder: () => ({
    statusCode: 429,
    error: "Too Many Requests",
    message: "Rate limit exceeded. Please try again later.",
  }),
});

// Security headers
fastify.addHook("onSend", async (_request, reply, payload) => {
  reply.header("X-Content-Type-Options", "nosniff");
  reply.header("X-Frame-Options", "DENY");
  reply.header("Referrer-Policy", "no-referrer");
  reply.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (config.env === "production") {
    reply.header(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains"
    );
  }
  return payload;
});

// Health check
fastify.get("/health", async () => {
  return { status: "ok", timestamp: Date.now() };
});

// Register routes
await fastify.register(authRoutes, { prefix: "/api/v1/auth" });
await fastify.register(userRoutes, { prefix: "/api/v1/users" });
await fastify.register(cardRoutes, { prefix: "/api/v1/cards" });
await fastify.register(deckRoutes, { prefix: "/api/v1/decks" });
await fastify.register(battleRoutes, { prefix: "/api/v1/battles" });
await fastify.register(practiceRoutes, { prefix: "/api/v1/practice" });

// Initialize Battle Manager (WebSocket handler)
new BattleManager(fastify);

// Start server
async function start() {
  try {
    // Initialize database
    await initDatabase(fastify.log);

    // Start listening
    await fastify.listen({
      port: config.port,
      host: config.host,
    });

    fastify.log.info(`Server running on http://${config.host}:${config.port}`);
    fastify.log.info(`Environment: ${config.env}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

start();

// Graceful shutdown
let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  fastify.log.info(`${signal} received, shutting down`);
  setTimeout(() => process.exit(1), 8_000).unref();
  let code = 0;
  try {
    await fastify.close();
    await pgClient.end({ timeout: 5 });
  } catch (err) {
    fastify.log.error(err);
    code = 1;
  } finally {
    process.exit(code);
  }
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
