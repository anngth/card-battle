/**
 * Cooldown Manager Service
 * Manages ability cooldown tracking
 *
 * **Validates: Requirements 9.1, 9.2, 9.3, 9.4**
 */

import { AbilityCooldown } from "@tk/shared";

export class CooldownManager {
  private cooldowns: Map<string, AbilityCooldown[]> = new Map();

  /**
   * Start cooldown for an ability
   */
  startCooldown(
    cardId: string,
    abilityId: string,
    cooldownTurns: number
  ): void {
    if (cooldownTurns <= 0) return;

    const key = this.getKey(cardId);
    let cardCooldowns = this.cooldowns.get(key);

    if (!cardCooldowns) {
      cardCooldowns = [];
      this.cooldowns.set(key, cardCooldowns);
    }

    // Check if cooldown already exists
    const existing = cardCooldowns.find((c) => c.abilityId === abilityId);
    if (existing) {
      existing.remainingTurns = cooldownTurns;
    } else {
      cardCooldowns.push({
        cardId,
        abilityId,
        remainingTurns: cooldownTurns,
      });
    }
  }

  /**
   * Check if an ability is on cooldown
   */
  isOnCooldown(cardId: string, abilityId: string): boolean {
    const key = this.getKey(cardId);
    const cardCooldowns = this.cooldowns.get(key);

    if (!cardCooldowns) return false;

    const cooldown = cardCooldowns.find((c) => c.abilityId === abilityId);
    return cooldown ? cooldown.remainingTurns > 0 : false;
  }

  /**
   * Get remaining cooldown turns for an ability
   */
  getRemainingCooldown(cardId: string, abilityId: string): number {
    const key = this.getKey(cardId);
    const cardCooldowns = this.cooldowns.get(key);

    if (!cardCooldowns) return 0;

    const cooldown = cardCooldowns.find((c) => c.abilityId === abilityId);
    return cooldown ? cooldown.remainingTurns : 0;
  }

  /**
   * Process turn end - decrement all cooldowns
   */
  processTurnEnd(): void {
    for (const [key, cardCooldowns] of this.cooldowns.entries()) {
      for (const cooldown of cardCooldowns) {
        if (cooldown.remainingTurns > 0) {
          cooldown.remainingTurns--;
        }
      }

      // Remove expired cooldowns
      const activeCooldowns = cardCooldowns.filter((c) => c.remainingTurns > 0);
      if (activeCooldowns.length === 0) {
        this.cooldowns.delete(key);
      } else {
        this.cooldowns.set(key, activeCooldowns);
      }
    }
  }

  /**
   * Get all cooldowns for a card
   */
  getCardCooldowns(cardId: string): AbilityCooldown[] {
    const key = this.getKey(cardId);
    return this.cooldowns.get(key) || [];
  }

  /**
   * Clear all cooldowns (for battle end)
   */
  clear(): void {
    this.cooldowns.clear();
  }

  /**
   * Remove cooldowns for a specific card (when card dies)
   */
  removeCardCooldowns(cardId: string): void {
    const key = this.getKey(cardId);
    this.cooldowns.delete(key);
  }

  private getKey(cardId: string): string {
    return cardId;
  }
}
