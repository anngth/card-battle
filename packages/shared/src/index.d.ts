export * from './types/cards';
export * from './types/user';
export * from './types/battle';
export declare const GAME_CONFIG: {
    readonly MAX_HEALTH: 30;
    readonly MAX_ENERGY: 10;
    readonly MAX_HAND_SIZE: 7;
    readonly MAX_BOARD_SIZE: 7;
    readonly TURN_TIME_SECONDS: 120;
    readonly INITIAL_HAND_SIZE: 5;
    readonly CARDS_PER_TURN: 1;
};
export declare function calculateDamage(attack: number, defense: number): number;
export declare function calculateEnergyGain(faction: string): number;
export declare function calculateExpGain(winnerLevel: number, loserLevel: number, isWinner: boolean): number;
