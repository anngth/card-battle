import { randomInt } from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { PRACTICE_RULES, practiceMoveSchema } from "@tk/shared";
import { db } from "../db/init";
import { decks, users } from "../db/schema";
import { practiceDeck, provisionStarter, starterCards, starterFaction } from "../services/practice/decks";
import {
  applyPracticeMove, makePracticeGame, practiceView, runPracticeBot,
} from "../services/practice/rules";
import { oldestFinishedSession, type PracticeSession } from "../services/practice/sessions";

const startSchema = z.object({ id: z.uuid(), deckId: z.uuid() });
const actionSchema = z.object({ id: z.uuid(), revision: z.number().int().nonnegative(), move: practiceMoveSchema });
const idleLifetime = 60 * 60 * 1000;
const maxMatches = 300;

export const practiceRoutes: FastifyPluginAsync = async (app) => {
  const matches = new Map<string, PracticeSession>();
  const auth = { preHandler: app.authenticate };

  function expireIdleMatches(now: number) {
    for (const [userId, match] of matches) {
      if (now - match.touched >= idleLifetime) matches.delete(userId);
    }
  }

  // All responses contain account-specific information, including the private hand.
  app.addHook("onSend", async (_request, reply, payload) => {
    reply.header("Cache-Control", "no-store");
    return payload;
  });

  app.get("/", auth, async (request) => {
    const { userId } = request.user as { userId: string };
    const now = Date.now();
    expireIdleMatches(now);
    const match = matches.get(userId);
    if (match && !match.game.result) match.touched = now;
    return { match: match ? practiceView(match.game) : null };
  });

  app.post("/starter", auth, async (request, reply) => {
    const { userId } = request.user as { userId: string };
    const [user] = await db.select({ faction: users.faction }).from(users).where(eq(users.id, userId));
    if (!user) return reply.code(404).send({ error: "Account not found." });
    const deck = await db.transaction((tx) => provisionStarter(tx, userId, starterFaction(user.faction)));
    return { deck };
  });

  app.post("/start", auth, async (request, reply) => {
    const body = startSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send({ error: "Choose a deck to start a practice match." });
    const { userId } = request.user as { userId: string };
    const { id, deckId } = body.data;
    expireIdleMatches(Date.now());

    const current = matches.get(userId);
    if (current && (current.game.id === id || !current.game.result)) {
      if (!current.game.result) current.touched = Date.now();
      return { match: practiceView(current.game) };
    }
    // Repeated start requests share the active match. The marker also prevents a
    // request that was loading a deck from replacing a just-finished new match.
    const [deck] = await db.select().from(decks).where(and(eq(decks.id, deckId), eq(decks.userId, userId)));
    if (!deck) return reply.code(404).send({ error: "Deck not found." });
    const playerCards = await practiceDeck(userId, deck);
    if (!playerCards) {
      return reply.code(400).send({ error: `Practice decks need ${PRACTICE_RULES.deckSize} supported cards that you own.` });
    }
    const opponents = ["Wei", "Shu", "Wu"].filter((faction) => faction !== deck.faction);
    const faction = starterFaction(opponents[randomInt(opponents.length)]);
    const botCards = await starterCards(db, faction);
    const refreshed = matches.get(userId);
    if (refreshed && (refreshed !== current || refreshed.game.id === id || !refreshed.game.result)) {
      return { match: practiceView(refreshed.game) };
    }
    const atCapacity = !refreshed && matches.size >= maxMatches;
    const finished = atCapacity ? oldestFinishedSession(matches) : undefined;
    if (atCapacity && finished === undefined) {
      return reply.code(503).send({ error: "Practice is full. Please try again later." });
    }
    const game = makePracticeGame(id, deckId, {
      name: deck.name, faction: starterFaction(deck.faction), cards: playerCards,
    }, { name: `${faction} Starter`, faction, cards: botCards });
    runPracticeBot(game);
    if (finished !== undefined) matches.delete(finished);
    matches.set(userId, { game, touched: Date.now() });
    return { match: practiceView(game) };
  });

  app.post("/move", { ...auth, config: { rateLimit: { max: 240, timeWindow: "1 minute" } } }, async (request, reply) => {
    const body = actionSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send({ error: "Invalid practice move." });
    const { userId } = request.user as { userId: string };
    expireIdleMatches(Date.now());
    const match = matches.get(userId);
    if (!match || match.game.id !== body.data.id) {
      return reply.code(404).send({ error: "This practice match is no longer available." });
    }
    if (body.data.revision !== match.game.revision || match.game.result) {
      return reply.code(409).send({ error: "The match has changed. Review the current board." });
    }
    const game = structuredClone(match.game);
    if (!applyPracticeMove(game, "player", body.data.move)) {
      return reply.code(400).send({ error: "This move is unavailable. Select a ready unit or a legal card and target." });
    }
    runPracticeBot(game);
    game.revision++;
    matches.set(userId, { game, touched: Date.now() });
    return { match: practiceView(game) };
  });
};
