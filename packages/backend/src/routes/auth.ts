import { FastifyPluginAsync } from "fastify";
import * as argon2 from "argon2";
import { RegisterSchema, LoginSchema } from "@tk/shared";
import { db } from "../db/init";
import { users, userStats, userCards, cards } from "../db/schema";
import { eq, or, sql } from "drizzle-orm";
import { ZodError } from "zod";

const authRateLimit = {
  config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
};

export const authRoutes: FastifyPluginAsync = async (fastify) => {
  // Register new user
  fastify.post("/register", authRateLimit, async (request, reply) => {
    try {
      const body = RegisterSchema.parse(request.body);

      // Check if user exists
      const existing = await db
        .select({ id: users.id })
        .from(users)
        .where(
          or(eq(users.email, body.email), eq(users.username, body.username))
        );

      if (existing.length > 0) {
        return reply.code(400).send({ error: "User already exists" });
      }

      // Hash password
      const passwordHash = await argon2.hash(body.password);

      // Create user, stats and starter cards atomically
      const user = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(users)
          .values({
            username: body.username,
            email: body.email,
            passwordHash,
            faction: body.faction,
          })
          .returning({
            id: users.id,
            username: users.username,
            email: users.email,
            level: users.level,
            rating: users.rating,
            faction: users.faction,
          });

        await tx.insert(userStats).values({ userId: created.id });
        await giveStarterCards(tx, created.id, body.faction);
        return created;
      });

      // Generate tokens
      const accessToken = fastify.jwt.sign(
        { userId: user.id, username: user.username, type: "access" },
        { expiresIn: "15m" }
      );

      const refreshToken = fastify.jwt.sign(
        { userId: user.id, type: "refresh" },
        { expiresIn: "7d" }
      );

      return {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          level: user.level,
          rating: user.rating,
          faction: user.faction,
        },
        accessToken,
        refreshToken,
        expiresIn: 900, // 15 minutes
      };
    } catch (error) {
      fastify.log.error(error);
      if (error instanceof ZodError || (error as Error)?.name === "ZodError") {
        return reply.code(400).send({
          error: "Registration failed",
          issues: (error as ZodError).issues,
        });
      }
      return reply.code(400).send({ error: "Registration failed" });
    }
  });

  // Login
  fastify.post("/login", authRateLimit, async (request, reply) => {
    try {
      const body = LoginSchema.parse(request.body);

      // Find user
      const [user] = await db
        .select({
          id: users.id,
          username: users.username,
          email: users.email,
          passwordHash: users.passwordHash,
          level: users.level,
          rating: users.rating,
          faction: users.faction,
        })
        .from(users)
        .where(eq(users.email, body.email));

      if (!user) {
        return reply.code(401).send({ error: "Invalid credentials" });
      }

      // Verify password
      const valid = await argon2.verify(user.passwordHash, body.password);
      if (!valid) {
        return reply.code(401).send({ error: "Invalid credentials" });
      }

      // Update last login
      await db
        .update(users)
        .set({ lastLogin: new Date() })
        .where(eq(users.id, user.id));

      // Generate tokens
      const accessToken = fastify.jwt.sign(
        { userId: user.id, username: user.username, type: "access" },
        { expiresIn: "15m" }
      );

      const refreshToken = fastify.jwt.sign(
        { userId: user.id, type: "refresh" },
        { expiresIn: "7d" }
      );

      return {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          level: user.level,
          rating: user.rating,
          faction: user.faction,
        },
        accessToken,
        refreshToken,
        expiresIn: 900,
      };
    } catch (error) {
      fastify.log.error(error);
      return reply.code(400).send({ error: "Login failed" });
    }
  });

  // Refresh token
  fastify.post("/refresh", async (request, reply) => {
    try {
      const { refreshToken } = request.body as { refreshToken: string };
      const decoded = fastify.jwt.verify(refreshToken) as {
        userId: string;
        type?: string;
      };

      if (decoded.type !== "refresh") {
        return reply.code(401).send({ error: "Invalid refresh token" });
      }

      const [user] = await db
        .select({ username: users.username })
        .from(users)
        .where(eq(users.id, decoded.userId));
      if (!user) {
        return reply.code(401).send({ error: "Invalid refresh token" });
      }

      const accessToken = fastify.jwt.sign(
        { userId: decoded.userId, username: user.username, type: "access" },
        { expiresIn: "15m" }
      );

      return { accessToken, expiresIn: 900 };
    } catch (error) {
      return reply.code(401).send({ error: "Invalid refresh token" });
    }
  });
};

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function giveStarterCards(tx: Tx, userId: string, faction: string) {
  // Get 10 starter cards based on faction
  const starterCards = await tx
    .select({ id: cards.id })
    .from(cards)
    .where(or(eq(cards.faction, faction), eq(cards.faction, "Neutral")))
    .orderBy(cards.energyCost)
    .limit(10);

  if (starterCards.length === 0) return;

  await tx
    .insert(userCards)
    .values(
      starterCards.map((card) => ({ userId, cardId: card.id, quantity: 3 }))
    )
    .onConflictDoUpdate({
      target: [userCards.userId, userCards.cardId],
      set: { quantity: sql`${userCards.quantity} + 3` },
    });
}
