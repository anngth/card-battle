import { z } from 'zod';
import { Card } from './cards';

export enum BattleType {
  RANKED = 'Ranked',
  CASUAL = 'Casual',
  CAMPAIGN = 'Campaign',
  EVENT = 'Event'
}

export enum BattleStatus {
  WAITING = 'waiting',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  ABANDONED = 'abandoned'
}

export interface BattlePlayer {
  userId: string;
  username: string;
  deckId: string;
  health: number;
  energy: number;
  hand: Card[];
  deck?: Card[];
  spentAttackers?: string[];
  shortages?: number;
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

export interface BattlePlayerView extends Omit<BattlePlayer, "deckId" | "hand" | "deck" | "spentAttackers"> {
  handCount: number;
  deckCount?: number;
  readyAttackers?: string[];
  hand?: Card[];
}

export interface BattleView extends Omit<BattleState, "player1" | "player2"> {
  player1: BattlePlayerView;
  player2: BattlePlayerView;
  playOptions?: RankedPlayOption[];
}

export enum BattleAction {
  PLAY_CARD = 'play_card',
  ATTACK = 'attack',
  USE_ABILITY = 'use_ability',
  END_TURN = 'end_turn',
  SURRENDER = 'surrender'
}

export interface PlayCardAction {
  action: BattleAction.PLAY_CARD;
  cardId: string;
  targetId?: string;
  position?: number;
}

export interface RankedPlayOption {
  cardId: string;
  targetId?: string;
  cost: number;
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

export type BattleActionPayload =
  | PlayCardAction
  | AttackAction
  | UseAbilityAction
  | EndTurnAction
  | SurrenderAction;

export const BattleActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal(BattleAction.PLAY_CARD),
    cardId: z.string(),
    targetId: z.string().optional(),
    position: z.number().int().nonnegative().optional(),
  }),
  z.object({
    action: z.literal(BattleAction.ATTACK),
    attackerId: z.string(),
    targetId: z.string()
  }),
  z.object({
    action: z.literal(BattleAction.USE_ABILITY),
    cardId: z.string(),
    abilityId: z.string(),
    targetId: z.string().optional()
  }),
  z.object({
    action: z.literal(BattleAction.END_TURN)
  }),
  z.object({
    action: z.literal(BattleAction.SURRENDER)
  })
]);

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
