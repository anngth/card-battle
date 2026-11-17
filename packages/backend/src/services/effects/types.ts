/**
 * Effect Handler Types
 * Base interfaces and types for ability effect handlers
 */

import {
  AbilityContext,
  AppliedEffect,
  StateChange,
  Target,
  AbilityEffect,
} from "@tk/shared";
import { BattleState, BattlePlayer } from "@tk/shared";
import { Card } from "@tk/shared";

// ============================================
// Effect Handler Interface
// ============================================

export interface EffectHandlerResult {
  effects: AppliedEffect[];
  stateChanges: StateChange[];
}

export interface EffectHandler {
  apply(
    battle: BattleState,
    context: AbilityContext,
    target: Target
  ): EffectHandlerResult;
}

// ============================================
// Helper Functions
// ============================================

/**
 * Find a card in the battle state by ID
 */
export function findCard(battle: BattleState, cardId: string): Card | null {
  // Search in player1's board
  const p1Card = battle.player1.board.find((c) => c.id === cardId);
  if (p1Card) return p1Card;

  // Search in player2's board
  const p2Card = battle.player2.board.find((c) => c.id === cardId);
  if (p2Card) return p2Card;

  return null;
}

/**
 * Find a player in the battle state by ID
 */
export function findPlayer(
  battle: BattleState,
  playerId: string
): BattlePlayer | null {
  if (battle.player1.userId === playerId) return battle.player1;
  if (battle.player2.userId === playerId) return battle.player2;
  return null;
}

/**
 * Get the opponent player
 */
export function getOpponent(
  battle: BattleState,
  playerId: string
): BattlePlayer | null {
  if (battle.player1.userId === playerId) return battle.player2;
  if (battle.player2.userId === playerId) return battle.player1;
  return null;
}

/**
 * Get max health for a card (original health value)
 */
export function getMaxHealth(card: Card): number {
  // In battle, cards may have a maxHealth property
  // Otherwise use the base health value
  return (card as any).maxHealth ?? card.health;
}

/**
 * Check if a card is alive
 */
export function isCardAlive(card: Card): boolean {
  return card.health > 0;
}
