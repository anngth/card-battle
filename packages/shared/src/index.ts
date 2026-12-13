// Cards
export * from "./types/cards";

// Users
export * from "./types/user";

// Battle
export * from "./types/battle";
export * from "./types/practice";

// Abilities
export * from "./types/abilities";
export * from "./abilities/serializer";

// API Response Schemas
export * from "./types/api";

/**
 * Game Configuration Constants
 * These values define the core game mechanics and limits
 */
export const GAME_CONFIG = {
  /** Maximum player health at start of battle */
  MAX_HEALTH: 30,
  /** Maximum energy a player can accumulate */
  MAX_ENERGY: 10,
  /** Maximum cards a player can hold in hand */
  MAX_HAND_SIZE: 7,
  /** Maximum cards a player can have on the board */
  MAX_BOARD_SIZE: 7,
  /** Time limit per turn in seconds */
  TURN_TIME_SECONDS: 120,
  /** Number of cards drawn at battle start */
  INITIAL_HAND_SIZE: 5,
  /** Number of cards drawn per turn */
  CARDS_PER_TURN: 1,
  /** Minimum deck size */
  MIN_DECK_SIZE: 20,
  /** Maximum deck size */
  MAX_DECK_SIZE: 30,
  /** Maximum copies of same card in deck */
  MAX_CARD_COPIES: 2,
} as const;

/**
 * Calculate damage dealt after defense reduction
 * Formula: damage = attack * (1 - defense/10 * 0.5)
 * Defense provides up to 50% damage reduction at DEF=10
 *
 * @param attack - Attacker's attack value
 * @param defense - Defender's defense value
 * @returns Calculated damage (minimum 1)
 */
export function calculateDamage(attack: number, defense: number): number {
  const reduction = (defense / 10) * 0.5;
  return Math.max(1, Math.floor(attack * (1 - reduction)));
}

/**
 * Calculate energy gained per turn based on turn number
 * Energy increases by 1 each turn, capped at MAX_ENERGY
 *
 * @param turnNumber - Current turn number (1-indexed)
 * @returns Energy available for the turn
 */
export function calculateTurnEnergy(turnNumber: number): number {
  return Math.min(GAME_CONFIG.MAX_ENERGY, Math.floor(turnNumber / 2) + 1);
}

/**
 * Calculate experience points gained from a battle
 * Winners get more XP, with bonus for defeating higher-level opponents
 *
 * @param winnerLevel - Level of the winning player
 * @param loserLevel - Level of the losing player
 * @param isWinner - Whether calculating for the winner
 * @returns Experience points gained
 */
export function calculateExpGain(
  winnerLevel: number,
  loserLevel: number,
  isWinner: boolean
): number {
  const baseExp = 50;
  const levelDiff = Math.abs(winnerLevel - loserLevel);
  const multiplier = isWinner ? 1.0 + levelDiff * 0.1 : 0.3;
  return Math.floor(baseExp * multiplier);
}

/**
 * Calculate rating change after a battle (Elo-like system)
 *
 * @param winnerRating - Winner's current rating
 * @param loserRating - Loser's current rating
 * @returns Object with rating changes for winner and loser
 */
export function calculateRatingChange(
  winnerRating: number,
  loserRating: number
): { winnerChange: number; loserChange: number } {
  const K = 32; // K-factor
  const expectedWinner =
    1 / (1 + Math.pow(10, (loserRating - winnerRating) / 400));
  const winnerChange = Math.round(K * (1 - expectedWinner));
  const loserChange = -winnerChange;
  return { winnerChange, loserChange };
}
