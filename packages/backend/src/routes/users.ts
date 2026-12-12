import { FastifyPluginAsync } from "fastify";
import { db } from "../db/init";
import { users, userStats } from "../db/schema";
import { eq, desc } from "drizzle-orm";

export const userRoutes: FastifyPluginAsync = async (fastify) => {
  // Get user profile
  fastify.get("/profile", { preHandler: fastify.authenticate }, async (request, reply) => {
    try {
      const { userId } = request.user as { userId: string };

      const [user] = await db
        .select({
          id: users.id,
          username: users.username,
          email: users.email,
          level: users.level,
          exp: users.exp,
          rating: users.rating,
          faction: users.faction,
          createdAt: users.createdAt,
          wins: userStats.wins,
          losses: userStats.losses,
          totalBattles: userStats.totalBattles,
          winRate: userStats.winRate,
          currentStreak: userStats.currentStreak,
          bestStreak: userStats.bestStreak,
        })
        .from(users)
        .leftJoin(userStats, eq(users.id, userStats.userId))
        .where(eq(users.id, userId));

      if (!user) {
        return reply.code(404).send({ error: "User not found" });
      }

      return { user };
    } catch (error) {
      fastify.log.error(error);
      return reply.code(500).send({ error: "Failed to fetch profile" });
    }
  });

  // Get leaderboard
  fastify.get("/leaderboard", async (request, reply) => {
    try {
      const { limit = 100, offset = 0 } = request.query as {
        limit?: number;
        offset?: number;
      };

      const leaderboard = await db
        .select({
          id: users.id,
          username: users.username,
          level: users.level,
          rating: users.rating,
          faction: users.faction,
          wins: userStats.wins,
          losses: userStats.losses,
          totalBattles: userStats.totalBattles,
          winRate: userStats.winRate,
        })
        .from(users)
        .leftJoin(userStats, eq(users.id, userStats.userId))
        .where(eq(users.isActive, true))
        .orderBy(desc(users.rating))
        .limit(Number(limit))
        .offset(Number(offset));

      return { leaderboard };
    } catch (error) {
      fastify.log.error(error);
      return reply.code(500).send({ error: "Failed to fetch leaderboard" });
    }
  });

  // Get user stats
  fastify.get("/stats/:userId", async (request, reply) => {
    try {
      const { userId } = request.params as { userId: string };

      const [stats] = await db
        .select()
        .from(userStats)
        .where(eq(userStats.userId, userId));

      if (!stats) {
        return reply.code(404).send({ error: "Stats not found" });
      }

      return { stats };
    } catch (error) {
      fastify.log.error(error);
      return reply.code(500).send({ error: "Failed to fetch stats" });
    }
  });
};
