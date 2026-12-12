import { FastifyPluginAsync } from "fastify";
import { db } from "../db/init";
import { cards, userCards } from "../db/schema";
import { eq, asc } from "drizzle-orm";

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
  fastify.post("/craft", { preHandler: fastify.authenticate }, async (_request, reply) => {
    return reply.code(501).send({
      error: "Card crafting is not yet implemented",
    });
  });
};
