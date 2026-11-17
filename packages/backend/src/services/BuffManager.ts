/**
 * Buff Manager Service
 * Manages buff/debuff application, stacking, and duration tracking
 *
 * **Validates: Requirements 4.1, 4.2, 4.3, 4.4, 10.1, 10.2, 10.3, 10.4**
 */

import {
  ActiveEffect,
  AbilityEffect,
  StackBehavior,
  BattleState,
  Card,
} from "@tk/shared";
import { findPlayer } from "./effects/types";

const MAX_EFFECTS_PER_UNIT = 5;

export class BuffManager {
  /**
   * Apply a buff/debuff to a target card
   */
  applyBuff(
    battle: BattleState,
    targetCardId: string,
    effect: ActiveEffect
  ): boolean {
    const card = this.findCardInBattle(battle, targetCardId);
    if (!card) return false;

    // Initialize activeEffects array if needed
    if (!(card as any).activeEffects) {
      (card as any).activeEffects = [];
    }

    const activeEffects: ActiveEffect[] = (card as any).activeEffects;

    // Handle stacking behavior
    const existingEffect = activeEffects.find(
      (e) =>
        e.effect === effect.effect &&
        e.sourceAbilityId === effect.sourceAbilityId
    );

    if (existingEffect) {
      switch (effect.stackBehavior) {
        case StackBehavior.REFRESH:
          // Keep higher value, refresh duration
          existingEffect.value = Math.max(existingEffect.value, effect.value);
          existingEffect.remainingDuration = effect.remainingDuration;
          return true;

        case StackBehavior.STACK:
          // Add values together
          existingEffect.value += effect.value;
          existingEffect.remainingDuration = Math.max(
            existingEffect.remainingDuration,
            effect.remainingDuration
          );
          this.applyStatChange(card, effect);
          return true;

        case StackBehavior.REPLACE:
          // Remove old effect and apply new
          this.removeStatChange(card, existingEffect);
          const index = activeEffects.indexOf(existingEffect);
          activeEffects[index] = effect;
          this.applyStatChange(card, effect);
          return true;

        case StackBehavior.IGNORE:
          // Don't apply if same type exists
          return false;
      }
    }

    // Check max effects limit
    if (activeEffects.length >= MAX_EFFECTS_PER_UNIT) {
      // Remove oldest effect
      const oldest = activeEffects.reduce((prev, curr) =>
        prev.appliedAt < curr.appliedAt ? prev : curr
      );
      this.removeStatChange(card, oldest);
      const oldestIndex = activeEffects.indexOf(oldest);
      activeEffects.splice(oldestIndex, 1);
    }

    // Add new effect
    activeEffects.push(effect);
    this.applyStatChange(card, effect);

    return true;
  }

  /**
   * Process buff durations at turn end
   */
  processTurnEnd(battle: BattleState, playerId: string): void {
    const player = findPlayer(battle, playerId);
    if (!player) return;

    for (const card of player.board) {
      const activeEffects: ActiveEffect[] = (card as any).activeEffects;
      if (!activeEffects) continue;

      const expiredEffects: ActiveEffect[] = [];

      for (const effect of activeEffects) {
        effect.remainingDuration--;

        if (effect.remainingDuration <= 0) {
          expiredEffects.push(effect);
        }
      }

      // Remove expired effects and restore stats
      for (const expired of expiredEffects) {
        this.removeStatChange(card, expired);
        const index = activeEffects.indexOf(expired);
        if (index > -1) {
          activeEffects.splice(index, 1);
        }
      }
    }
  }

  /**
   * Get all active effects on a card
   */
  getActiveEffects(card: Card): ActiveEffect[] {
    return (card as any).activeEffects || [];
  }

  /**
   * Apply stat modification from effect
   */
  private applyStatChange(card: Card, effect: ActiveEffect): void {
    switch (effect.effect) {
      case AbilityEffect.BUFF_ATTACK:
        card.attack += effect.value;
        break;
      case AbilityEffect.BUFF_DEFENSE:
        card.defense += effect.value;
        break;
      case AbilityEffect.DEBUFF_ATTACK:
        card.attack = Math.max(0, card.attack - effect.value);
        break;
      case AbilityEffect.DEBUFF_DEFENSE:
        card.defense = Math.max(0, card.defense - effect.value);
        break;
    }
  }

  /**
   * Remove stat modification from effect
   */
  private removeStatChange(card: Card, effect: ActiveEffect): void {
    switch (effect.effect) {
      case AbilityEffect.BUFF_ATTACK:
        card.attack -= effect.value;
        break;
      case AbilityEffect.BUFF_DEFENSE:
        card.defense -= effect.value;
        break;
      case AbilityEffect.DEBUFF_ATTACK:
        card.attack += effect.value;
        break;
      case AbilityEffect.DEBUFF_DEFENSE:
        card.defense += effect.value;
        break;
    }
  }

  /**
   * Find a card in the battle state
   */
  private findCardInBattle(battle: BattleState, cardId: string): Card | null {
    const p1Card = battle.player1.board.find((c) => c.id === cardId);
    if (p1Card) return p1Card;

    const p2Card = battle.player2.board.find((c) => c.id === cardId);
    if (p2Card) return p2Card;

    return null;
  }
}
