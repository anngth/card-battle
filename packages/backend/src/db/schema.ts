import {
  pgTable,
  uuid,
  varchar,
  integer,
  bigint,
  boolean,
  timestamp,
  jsonb,
  real,
  index,
  uniqueIndex,
  text,
} from "drizzle-orm/pg-core";

// ============================================
// Users Table
// ============================================
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    username: varchar("username", { length: 32 }).unique().notNull(),
    email: varchar("email", { length: 255 }).unique().notNull(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    level: integer("level").default(1),
    exp: bigint("exp", { mode: "number" }).default(0),
    rating: integer("rating").default(1000),
    faction: varchar("faction", { length: 20 }).notNull(),
    createdAt: timestamp("created_at").defaultNow(),
    lastLogin: timestamp("last_login").defaultNow(),
    isActive: boolean("is_active").default(true),
  },
  (table) => [
    index("idx_users_email").on(table.email),
    index("idx_users_username").on(table.username),
  ]
);

// ============================================
// Cards Table
// ============================================
export const cards = pgTable("cards", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 100 }).notNull(),
  type: varchar("type", { length: 20 }).notNull(),
  faction: varchar("faction", { length: 20 }).notNull(),
  rarity: varchar("rarity", { length: 20 }).notNull(),
  energyCost: integer("energy_cost").notNull(),
  attack: integer("attack").notNull(),
  defense: integer("defense").notNull(),
  health: integer("health").notNull(),
  morale: integer("morale").notNull(),
  abilities: jsonb("abilities").default([]),
  imageUrl: varchar("image_url", { length: 255 }),
  flavorText: text("flavor_text"),
  era: varchar("era", { length: 20 }).notNull(),
});

// ============================================
// User Cards Table (Inventory)
// ============================================
export const userCards = pgTable(
  "user_cards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    cardId: uuid("card_id").references(() => cards.id),
    quantity: integer("quantity").default(1),
    level: integer("level").default(1),
    awakened: boolean("awakened").default(false),
    transcended: boolean("transcended").default(false),
    acquiredAt: timestamp("acquired_at").defaultNow(),
  },
  (table) => [
    index("idx_user_cards_user_id").on(table.userId),
    uniqueIndex("unique_user_card").on(table.userId, table.cardId),
  ]
);

// ============================================
// Decks Table
// ============================================
export const decks = pgTable(
  "decks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 50 }).notNull(),
    faction: varchar("faction", { length: 20 }).notNull(),
    cards: jsonb("cards").notNull().$type<string[]>(),
    createdAt: timestamp("created_at").defaultNow(),
    lastModified: timestamp("last_modified").defaultNow(),
    winRate: real("win_rate").default(0),
    usageCount: integer("usage_count").default(0),
  },
  (table) => [index("idx_decks_user_id").on(table.userId)]
);

// ============================================
// Battles Table
// ============================================
export const battles = pgTable(
  "battles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: varchar("type", { length: 20 }).notNull(),
    player1Id: uuid("player1_id").references(() => users.id),
    player2Id: uuid("player2_id").references(() => users.id),
    winnerId: uuid("winner_id").references(() => users.id),
    player1DeckId: uuid("player1_deck_id").references(() => decks.id),
    player2DeckId: uuid("player2_deck_id").references(() => decks.id),
    durationSeconds: integer("duration_seconds"),
    battleData: jsonb("battle_data"),
    createdAt: timestamp("created_at").defaultNow(),
    startedAt: timestamp("started_at"),
    endedAt: timestamp("ended_at"),
  },
  (table) => [
    index("idx_battles_player1_id").on(table.player1Id),
    index("idx_battles_player2_id").on(table.player2Id),
    index("idx_battles_created_at").on(table.createdAt),
  ]
);

// ============================================
// User Stats Table
// ============================================
export const userStats = pgTable("user_stats", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  wins: integer("wins").default(0),
  losses: integer("losses").default(0),
  totalBattles: integer("total_battles").default(0),
  winRate: real("win_rate").default(0),
  currentStreak: integer("current_streak").default(0),
  bestStreak: integer("best_streak").default(0),
});
