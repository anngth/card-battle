import { FastifyPluginAsync } from "fastify";
import { db } from "../db/init";
import { battles, decks, users } from "../db/schema";
import { eq, or, and, desc } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { BattleState } from "@tk/shared";
import { toBattleView } from "../services/battleView";

export const battleRoutes: FastifyPluginAsync = async (fastify) => {
  // Get user's battle history
  fastify.get("/history", { preHandler: fastify.authenticate }, async (request, reply) => {
    try {
      const { userId } = request.user as { userId: string };

      // Create aliases for multiple user joins
      const player1 = alias(users, "player1");
      const player2 = alias(users, "player2");
      const winner = alias(users, "winner");

      const battleHistory = await db
        .select({
          id: battles.id,
          type: battles.type,
          player1Id: battles.player1Id,
          player2Id: battles.player2Id,
          winnerId: battles.winnerId,
          durationSeconds: battles.durationSeconds,
          createdAt: battles.createdAt,
          startedAt: battles.startedAt,
          endedAt: battles.endedAt,
          player1Name: player1.username,
          player2Name: player2.username,
          winnerName: winner.username,
        })
        .from(battles)
        .innerJoin(player1, eq(battles.player1Id, player1.id))
        .innerJoin(player2, eq(battles.player2Id, player2.id))
        .leftJoin(winner, eq(battles.winnerId, winner.id))
        .where(or(eq(battles.player1Id, userId), eq(battles.player2Id, userId)))
        .orderBy(desc(battles.createdAt))
        .limit(50);

      return { battles: battleHistory };
    } catch (error) {
      fastify.log.error(error);
      return reply.code(500).send({ error: "Failed to fetch battle history" });
    }
  });

  // Get battle details
  fastify.get("/:id", { preHandler: fastify.authenticate }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      const { userId } = request.user as { userId: string };

      const [battle] = await db
        .select()
        .from(battles)
        .where(
          and(
            eq(battles.id, id),
            or(eq(battles.player1Id, userId), eq(battles.player2Id, userId)),
          ),
        );

      if (!battle) {
        return reply.code(404).send({ error: "Battle not found" });
      }

      const battleData = battle.battleData as BattleState | null;
      return { battle: { ...battle, battleData: battleData && toBattleView(battleData, userId) } };
    } catch (error) {
      fastify.log.error(error);
      return reply.code(500).send({ error: "Failed to fetch battle" });
    }
  });

  // Queue for ranked match
  fastify.post("/queue/ranked", { preHandler: fastify.authenticate }, async (request, reply) => {
    try {
      const { userId } = request.user as { userId: string };
      const { deckId } = request.body as { deckId: string };

      // Verify deck ownership
      const [deck] = await db
        .select({ id: decks.id })
        .from(decks)
        .where(and(eq(decks.id, deckId), eq(decks.userId, userId)));

      if (!deck) {
        return reply.code(404).send({ error: "Deck not found" });
      }

      // In production, this would add to matchmaking queue
      return {
        inQueue: true,
        deckId,
        estimatedWaitTime: 30,
      };
    } catch (error) {
      fastify.log.error(error);
      return reply.code(500).send({ error: "Failed to queue for battle" });
    }
  });
};
