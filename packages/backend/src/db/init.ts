import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { config } from "../config";
import * as schema from "./schema";
import * as relations from "./relations";

// Create postgres client
const client = postgres({
  host: config.database.host,
  port: config.database.port,
  database: config.database.database,
  username: config.database.user,
  password: config.database.password,
  max: config.database.max,
});

// Create Drizzle instance with schema
export const db = drizzle(client, { schema: { ...schema, ...relations } });

// Export raw sql client for migrations
export const sql = client;

// SQL statements for table creation (used when migrations haven't run yet)
const createTableStatements = [
  `CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(32) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    level INT DEFAULT 1,
    exp BIGINT DEFAULT 0,
    rating INT DEFAULT 1000,
    faction VARCHAR(20) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    last_login TIMESTAMP DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true
  )`,
  `CREATE TABLE IF NOT EXISTS cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    type VARCHAR(20) NOT NULL,
    faction VARCHAR(20) NOT NULL,
    rarity VARCHAR(20) NOT NULL,
    energy_cost INT NOT NULL,
    attack INT NOT NULL,
    defense INT NOT NULL,
    health INT NOT NULL,
    morale INT NOT NULL,
    abilities JSONB DEFAULT '[]',
    image_url VARCHAR(255),
    flavor_text TEXT,
    era VARCHAR(20) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS user_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    card_id UUID REFERENCES cards(id),
    quantity INT DEFAULT 1,
    level INT DEFAULT 1,
    awakened BOOLEAN DEFAULT false,
    transcended BOOLEAN DEFAULT false,
    acquired_at TIMESTAMP DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS decks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    faction VARCHAR(20) NOT NULL,
    cards JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    last_modified TIMESTAMP DEFAULT NOW(),
    win_rate FLOAT DEFAULT 0,
    usage_count INT DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS battles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type VARCHAR(20) NOT NULL,
    player1_id UUID REFERENCES users(id),
    player2_id UUID REFERENCES users(id),
    winner_id UUID REFERENCES users(id),
    player1_deck_id UUID REFERENCES decks(id),
    player2_deck_id UUID REFERENCES decks(id),
    duration_seconds INT,
    battle_data JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    started_at TIMESTAMP,
    ended_at TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS user_stats (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    wins INT DEFAULT 0,
    losses INT DEFAULT 0,
    total_battles INT DEFAULT 0,
    win_rate FLOAT DEFAULT 0,
    current_streak INT DEFAULT 0,
    best_streak INT DEFAULT 0
  )`,
];

const createIndexStatements = [
  "CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)",
  "CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)",
  "CREATE INDEX IF NOT EXISTS idx_user_cards_user_id ON user_cards(user_id)",
  "CREATE INDEX IF NOT EXISTS idx_decks_user_id ON decks(user_id)",
  "CREATE INDEX IF NOT EXISTS idx_battles_player1_id ON battles(player1_id)",
  "CREATE INDEX IF NOT EXISTS idx_battles_player2_id ON battles(player2_id)",
  "CREATE INDEX IF NOT EXISTS idx_battles_created_at ON battles(created_at)",
];

export interface DbLogger {
  info(msg: string): void;
  error(obj: unknown, msg?: string): void;
}

const defaultLogger: DbLogger = {
  info: (msg) => console.log(msg),
  error: (obj, msg) => console.error(msg ?? "Database error", obj),
};

export async function initDatabase(logger: DbLogger = defaultLogger) {
  try {
    // Create tables
    for (const statement of createTableStatements) {
      await sql.unsafe(statement);
    }

    // Create indexes
    for (const statement of createIndexStatements) {
      await sql.unsafe(statement);
    }

    // Add unique constraint on user_cards
    await sql.unsafe(`
      DO $$ 
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'unique_user_card'
        ) THEN
          ALTER TABLE user_cards ADD CONSTRAINT unique_user_card UNIQUE (user_id, card_id);
        END IF;
      END $$;
    `);

    logger.info("Database initialized successfully");

    // Seed starter cards
    const { seedStarterCards } = await import("./seed");
    await seedStarterCards(logger);
  } catch (error) {
    logger.error(error, "Database initialization failed");
    throw error;
  }
}
