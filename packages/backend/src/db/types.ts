import { InferSelectModel, InferInsertModel } from "drizzle-orm";
import { users, cards, userCards, decks, battles, userStats } from "./schema";

// ============================================
// Select Types (for query results)
// ============================================
export type User = InferSelectModel<typeof users>;
export type Card = InferSelectModel<typeof cards>;
export type UserCard = InferSelectModel<typeof userCards>;
export type Deck = InferSelectModel<typeof decks>;
export type Battle = InferSelectModel<typeof battles>;
export type UserStat = InferSelectModel<typeof userStats>;

// ============================================
// Insert Types (for creating records)
// ============================================
export type NewUser = InferInsertModel<typeof users>;
export type NewCard = InferInsertModel<typeof cards>;
export type NewUserCard = InferInsertModel<typeof userCards>;
export type NewDeck = InferInsertModel<typeof decks>;
export type NewBattle = InferInsertModel<typeof battles>;
export type NewUserStat = InferInsertModel<typeof userStats>;

// ============================================
// Partial Update Types
// ============================================
export type UpdateUser = Partial<Omit<NewUser, "id">>;
export type UpdateCard = Partial<Omit<NewCard, "id">>;
export type UpdateDeck = Partial<Omit<NewDeck, "id">>;
export type UpdateBattle = Partial<Omit<NewBattle, "id">>;
export type UpdateUserStat = Partial<Omit<NewUserStat, "userId">>;
