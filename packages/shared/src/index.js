// Cards
export * from './types/cards';
// Users
export * from './types/user';
// Battle
export * from './types/battle';
// Game Constants
export const GAME_CONFIG = {
    MAX_HEALTH: 30,
    MAX_ENERGY: 10,
    MAX_HAND_SIZE: 7,
    MAX_BOARD_SIZE: 7,
    TURN_TIME_SECONDS: 120,
    INITIAL_HAND_SIZE: 5,
    CARDS_PER_TURN: 1
};
// Utility Functions
export function calculateDamage(attack, defense) {
    const reduction = defense / 10 * 0.5; // 50% max reduction at DEF=10
    return Math.max(1, Math.floor(attack * (1 - reduction)));
}
export function calculateEnergyGain(faction) {
    const baseGain = 1;
    const factionMultiplier = {
        Wei: 1.0,
        Shu: 1.2,
        Wu: 1.5,
        Neutral: 1.0
    };
    return Math.min(10, baseGain * (factionMultiplier[faction] || 1.0));
}
export function calculateExpGain(winnerLevel, loserLevel, isWinner) {
    const basExp = 50;
    const levelDiff = Math.abs(winnerLevel - loserLevel);
    const multiplier = isWinner ? 1.0 + (levelDiff * 0.1) : 0.3;
    return Math.floor(basExp * multiplier);
}
