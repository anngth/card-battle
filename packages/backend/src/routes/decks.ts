import { FastifyPluginAsync } from "fastify";
import { DeckSchema, Faction, GAME_CONFIG } from "@tk/shared";
import { db } from "../db/init";
import { cards, decks, userCards } from "../db/schema";
import { eq, and, inArray, desc } from "drizzle-orm";

async function validateDeckCards(userId: string, faction: Faction, cardIds: string[]) {
  const owned = await db
    .select({ cardId: userCards.cardId, quantity: userCards.quantity, faction: cards.faction })
    .from(userCards)
    .innerJoin(cards, eq(cards.id, userCards.cardId))
    .where(and(eq(userCards.userId, userId), inArray(userCards.cardId, cardIds)));
  const inventory = new Map(owned.map((card) => [card.cardId, card]));
  const counts = new Map<string, number>();
  for (const id of cardIds) counts.set(id, (counts.get(id) ?? 0) + 1);

  return [...counts].every(([id, count]) => {
    const card = inventory.get(id);
    return card &&
      (card.faction === faction || card.faction === Faction.NEUTRAL) &&
      count <= Math.min(card.quantity ?? 0, GAME_CONFIG.MAX_CARD_COPIES);
  });
}

const invalidCards = { error: "Use owned cards from your deck's faction or Neutral, with up to two copies per card" };

export const deckRoutes: FastifyPluginAsync = async (fastify) => {
  // Get user's decks
  fastify.get("/", { preHandler: fastify.authenticate }, async (request, reply) => {
    try {
      const { userId } = request.user as { userId: string };

      const userDecks = await db
        .select()
        .from(decks)
        .where(eq(decks.userId, userId))
        .orderBy(desc(decks.lastModified));

      return { decks: userDecks };
    } catch (error) {
      fastify.log.error(error);
      return reply.code(500).send({ error: "Failed to fetch decks" });
    }
  });

  // Get single deck
  fastify.get("/:id", { preHandler: fastify.authenticate }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string };

      const { userId } = request.user as { userId: string };

      const [deck] = await db
        .select()
        .from(decks)
        .where(and(eq(decks.id, id), eq(decks.userId, userId)));

      if (!deck) {
        return reply.code(404).send({ error: "Deck not found" });
      }

      return { deck };
    } catch (error) {
      fastify.log.error(error);
      return reply.code(500).send({ error: "Failed to fetch deck" });
    }
  });

  // Create deck
  fastify.post("/", { preHandler: fastify.authenticate }, async (request, reply) => {
    try {
      const { userId } = request.user as { userId: string };
      const reqBody = request.body as Record<string, unknown>;

      const body = DeckSchema.parse({ ...reqBody, userId });

      if (!(await validateDeckCards(userId, body.faction, body.cards))) {
        return reply.code(400).send(invalidCards);
      }

      const [deck] = await db
        .insert(decks)
        .values({
          userId,
          name: body.name,
          faction: body.faction,
          cards: body.cards,
        })
        .returning();

      return { deck };
    } catch (error) {
      fastify.log.error(error);
      return reply.code(400).send({ error: "Failed to create deck" });
    }
  });

  // Update deck
  fastify.put("/:id", { preHandler: fastify.authenticate }, async (request, reply) => {
    try {
      const { userId } = request.user as { userId: string };
      const { id } = request.params as { id: string };
      const reqBody = request.body as Record<string, unknown>;
      const body = DeckSchema.parse({ ...reqBody, userId });

      // Check ownership
      const [existing] = await db
        .select({ id: decks.id })
        .from(decks)
        .where(and(eq(decks.id, id), eq(decks.userId, userId)));

      if (!existing) {
        return reply.code(404).send({ error: "Deck not found" });
      }

      if (!(await validateDeckCards(userId, body.faction, body.cards))) {
        return reply.code(400).send(invalidCards);
      }

      const [deck] = await db
        .update(decks)
        .set({
          name: body.name,
          faction: body.faction,
          cards: body.cards,
          lastModified: new Date(),
        })
        .where(and(eq(decks.id, id), eq(decks.userId, userId)))
        .returning();

      if (!deck) return reply.code(404).send({ error: "Deck not found" });
      return { deck };
    } catch (error) {
      fastify.log.error(error);
      return reply.code(400).send({ error: "Failed to update deck" });
    }
  });

  // Delete deck
  fastify.delete("/:id", { preHandler: fastify.authenticate }, async (request, reply) => {
    try {
      const { userId } = request.user as { userId: string };
      const { id } = request.params as { id: string };

      await db
        .delete(decks)
        .where(and(eq(decks.id, id), eq(decks.userId, userId)));

      return { success: true };
    } catch (error) {
      fastify.log.error(error);
      return reply.code(500).send({ error: "Failed to delete deck" });
    }
  });
};
