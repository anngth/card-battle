import { FastifyPluginAsync } from "fastify";
import { DeckSchema } from "@tk/shared";
import { db } from "../db/init";
import { decks, userCards } from "../db/schema";
import { eq, and, inArray, desc } from "drizzle-orm";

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

      // Validate card ownership
      const ownedCards = await db
        .select({ cardId: userCards.cardId })
        .from(userCards)
        .where(
          and(
            eq(userCards.userId, userId),
            inArray(userCards.cardId, body.cards)
          )
        );

      const ownedCardIds = new Set(ownedCards.map((c) => c.cardId));
      const allOwned = body.cards.every((cardId) => ownedCardIds.has(cardId));

      if (!allOwned) {
        return reply
          .code(400)
          .send({ error: "You do not own all selected cards" });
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

      const [deck] = await db
        .update(decks)
        .set({
          name: body.name,
          faction: body.faction,
          cards: body.cards,
          lastModified: new Date(),
        })
        .where(eq(decks.id, id))
        .returning();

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
