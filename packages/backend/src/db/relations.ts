import { relations } from "drizzle-orm";
import { users, cards, userCards, decks, battles, userStats } from "./schema";

// ============================================
// Users Relations
// ============================================
export const usersRelations = relations(users, ({ many, one }) => ({
  userCards: many(userCards),
  decks: many(decks),
  battlesAsPlayer1: many(battles, { relationName: "player1" }),
  battlesAsPlayer2: many(battles, { relationName: "player2" }),
  battlesWon: many(battles, { relationName: "winner" }),
  stats: one(userStats),
}));

// ============================================
// Cards Relations
// ============================================
export const cardsRelations = relations(cards, ({ many }) => ({
  userCards: many(userCards),
}));

// ============================================
// User Cards Relations
// ============================================
export const userCardsRelations = relations(userCards, ({ one }) => ({
  user: one(users, {
    fields: [userCards.userId],
    references: [users.id],
  }),
  card: one(cards, {
    fields: [userCards.cardId],
    references: [cards.id],
  }),
}));

// ============================================
// Decks Relations
// ============================================
export const decksRelations = relations(decks, ({ one, many }) => ({
  user: one(users, {
    fields: [decks.userId],
    references: [users.id],
  }),
  battlesAsPlayer1Deck: many(battles, { relationName: "player1Deck" }),
  battlesAsPlayer2Deck: many(battles, { relationName: "player2Deck" }),
}));

// ============================================
// Battles Relations
// ============================================
export const battlesRelations = relations(battles, ({ one }) => ({
  player1: one(users, {
    fields: [battles.player1Id],
    references: [users.id],
    relationName: "player1",
  }),
  player2: one(users, {
    fields: [battles.player2Id],
    references: [users.id],
    relationName: "player2",
  }),
  winner: one(users, {
    fields: [battles.winnerId],
    references: [users.id],
    relationName: "winner",
  }),
  player1Deck: one(decks, {
    fields: [battles.player1DeckId],
    references: [decks.id],
    relationName: "player1Deck",
  }),
  player2Deck: one(decks, {
    fields: [battles.player2DeckId],
    references: [decks.id],
    relationName: "player2Deck",
  }),
}));

// ============================================
// User Stats Relations
// ============================================
export const userStatsRelations = relations(userStats, ({ one }) => ({
  user: one(users, {
    fields: [userStats.userId],
    references: [users.id],
  }),
}));
