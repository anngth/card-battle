import { FastifyPluginAsync } from "fastify";
import { db } from "../db/init";
import { cards, userCards } from "../db/schema";
import { eq, asc, sql } from "drizzle-orm";

export const cardRoutes: FastifyPluginAsync = async (fastify) => {
  // Get all cards
  fastify.get("/", async (_request, reply) => {
    try {
      const allCards = await db
        .select()
        .from(cards)
        .orderBy(asc(cards.faction), asc(cards.energyCost));

      return { cards: allCards };
    } catch (error) {
      fastify.log.error(error);
      return reply.code(500).send({ error: "Failed to fetch cards" });
    }
  });

  // Get single card
  fastify.get("/:id", async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      const [card] = await db.select().from(cards).where(eq(cards.id, id));

      if (!card) {
        return reply.code(404).send({ error: "Card not found" });
      }

      return { card };
    } catch (error) {
      fastify.log.error(error);
      return reply.code(500).send({ error: "Failed to fetch card" });
    }
  });

  // Get user's card collection
  fastify.get("/collection/:userId", async (request, reply) => {
    try {
      const { userId } = request.params as { userId: string };

      const collection = await db
        .select({
          id: cards.id,
          name: cards.name,
          type: cards.type,
          faction: cards.faction,
          rarity: cards.rarity,
          energyCost: cards.energyCost,
          attack: cards.attack,
          defense: cards.defense,
          health: cards.health,
          morale: cards.morale,
          abilities: cards.abilities,
          imageUrl: cards.imageUrl,
          flavorText: cards.flavorText,
          era: cards.era,
          quantity: userCards.quantity,
          level: userCards.level,
          awakened: userCards.awakened,
          transcended: userCards.transcended,
          acquiredAt: userCards.acquiredAt,
        })
        .from(userCards)
        .innerJoin(cards, eq(userCards.cardId, cards.id))
        .where(eq(userCards.userId, userId))
        .orderBy(asc(cards.faction), asc(cards.rarity), asc(cards.name));

      return { collection };
    } catch (error) {
      fastify.log.error(error);
      return reply.code(500).send({ error: "Failed to fetch collection" });
    }
  });

  // Craft a card
  fastify.post("/craft", { preHandler: fastify.authenticate }, async (request, reply) => {
    try {
      const { userId } = request.user as { userId: string };
      const { cardId } = request.body as { cardId: string };

      // Check if user already has this card
      const [existing] = await db
        .select({ id: userCards.id, quantity: userCards.quantity })
        .from(userCards)
        .where(eq(userCards.userId, userId));

      if (existing) {
        // Increase quantity
        await db
          .update(userCards)
          .set({ quantity: sql`${userCards.quantity} + 1` })
          .where(eq(userCards.id, existing.id));
      } else {
        // Add new card
        await db.insert(userCards).values({
          userId,
          cardId,
          quantity: 1,
        });
      }

      return { success: true };
    } catch (error) {
      fastify.log.error(error);
      return reply.code(500).send({ error: "Failed to craft card" });
    }
  });
};
