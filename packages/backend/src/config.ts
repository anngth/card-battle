import { config as dotenvConfig } from "dotenv";

dotenvConfig();

const DEFAULT_JWT_SECRET = "dev-secret-change-in-production";

const KNOWN_PLACEHOLDER_SECRETS = new Set([
  DEFAULT_JWT_SECRET,
  "change-this-in-production",
]);

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET || DEFAULT_JWT_SECRET;

  // Validate JWT secret in production
  if (
    process.env.NODE_ENV === "production" &&
    (KNOWN_PLACEHOLDER_SECRETS.has(secret) ||
      /change[-_]?(this|me)/i.test(secret) ||
      secret.length < 32)
  ) {
    throw new Error(
      "JWT_SECRET must be set in production to a unique value of at least 32 characters."
    );
  }

  return secret;
}

const DEFAULT_DB_PASSWORD = "postgres";

function getDbPassword(): string {
  const password = process.env.DB_PASSWORD || DEFAULT_DB_PASSWORD;

  if (
    process.env.NODE_ENV === "production" &&
    (!process.env.DB_PASSWORD || password === DEFAULT_DB_PASSWORD)
  ) {
    throw new Error(
      "DB_PASSWORD must be set in production and cannot use the default value."
    );
  }

  return password;
}

export const config = {
  env: process.env.NODE_ENV || "development",
  host: process.env.HOST || "0.0.0.0",
  port: parseInt(process.env.PORT || "3000", 10),

  // JWT
  jwtSecret: getJwtSecret(),
  jwtExpiry: process.env.JWT_EXPIRY || "15m",
  refreshTokenExpiry: process.env.REFRESH_TOKEN_EXPIRY || "7d",

  // Database
  database: {
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT || "5432", 10),
    database: process.env.DB_NAME || "three_kingdoms",
    user: process.env.DB_USER || "postgres",
    password: getDbPassword(),
    max: parseInt(process.env.DB_POOL_SIZE || "20", 10),
  },

  // CORS
  corsOrigins: process.env.CORS_ORIGINS?.split(",") || [
    "http://localhost:5173",
  ],

  // Game Config
  game: {
    maxHandSize: 7,
    maxBoardSize: 7,
    turnTimeSeconds: 120,
    initialHealth: 30,
    maxEnergy: 10,
  },
} as const;
