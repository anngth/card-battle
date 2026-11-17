import { z } from 'zod';
import { Card } from './cards';
export declare enum BattleType {
    RANKED = "Ranked",
    CASUAL = "Casual",
    CAMPAIGN = "Campaign",
    EVENT = "Event"
}
export declare enum BattleStatus {
    WAITING = "waiting",
    IN_PROGRESS = "in_progress",
    COMPLETED = "completed",
    ABANDONED = "abandoned"
}
export interface BattlePlayer {
    userId: string;
    username: string;
    deckId: string;
    health: number;
    energy: number;
    hand: Card[];
    board: Card[];
    graveyard: Card[];
}
export interface BattleState {
    id: string;
    type: BattleType;
    status: BattleStatus;
    player1: BattlePlayer;
    player2: BattlePlayer;
    currentTurn: 1 | 2;
    turnNumber: number;
    turnTimer: number;
    winnerId?: string;
    createdAt: Date;
    startedAt?: Date;
    endedAt?: Date;
}
export declare enum BattleAction {
    PLAY_CARD = "play_card",
    ATTACK = "attack",
    USE_ABILITY = "use_ability",
    END_TURN = "end_turn",
    SURRENDER = "surrender"
}
export interface PlayCardAction {
    action: BattleAction.PLAY_CARD;
    cardId: string;
    position: number;
}
export interface AttackAction {
    action: BattleAction.ATTACK;
    attackerId: string;
    targetId: string;
}
export interface UseAbilityAction {
    action: BattleAction.USE_ABILITY;
    cardId: string;
    abilityId: string;
    targetId?: string;
}
export interface EndTurnAction {
    action: BattleAction.END_TURN;
}
export interface SurrenderAction {
    action: BattleAction.SURRENDER;
}
export type BattleActionPayload = PlayCardAction | AttackAction | UseAbilityAction | EndTurnAction | SurrenderAction;
export declare const BattleActionSchema: z.ZodDiscriminatedUnion<"action", [z.ZodObject<{
    action: z.ZodLiteral<BattleAction.PLAY_CARD>;
    cardId: z.ZodString;
    position: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    action: BattleAction.PLAY_CARD;
    cardId: string;
    position: number;
}, {
    action: BattleAction.PLAY_CARD;
    cardId: string;
    position: number;
}>, z.ZodObject<{
    action: z.ZodLiteral<BattleAction.ATTACK>;
    attackerId: z.ZodString;
    targetId: z.ZodString;
}, "strip", z.ZodTypeAny, {
    action: BattleAction.ATTACK;
    attackerId: string;
    targetId: string;
}, {
    action: BattleAction.ATTACK;
    attackerId: string;
    targetId: string;
}>, z.ZodObject<{
    action: z.ZodLiteral<BattleAction.USE_ABILITY>;
    cardId: z.ZodString;
    abilityId: z.ZodString;
    targetId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    action: BattleAction.USE_ABILITY;
    cardId: string;
    abilityId: string;
    targetId?: string | undefined;
}, {
    action: BattleAction.USE_ABILITY;
    cardId: string;
    abilityId: string;
    targetId?: string | undefined;
}>, z.ZodObject<{
    action: z.ZodLiteral<BattleAction.END_TURN>;
}, "strip", z.ZodTypeAny, {
    action: BattleAction.END_TURN;
}, {
    action: BattleAction.END_TURN;
}>, z.ZodObject<{
    action: z.ZodLiteral<BattleAction.SURRENDER>;
}, "strip", z.ZodTypeAny, {
    action: BattleAction.SURRENDER;
}, {
    action: BattleAction.SURRENDER;
}>]>;
export interface BattleResult {
    battleId: string;
    winnerId: string;
    loserId: string;
    duration: number;
    rewards: {
        gold: number;
        exp: number;
        ratingChange: number;
    };
}
