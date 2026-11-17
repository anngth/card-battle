/**
 * Property-Based Tests for Buff Manager
 *
 * **Feature: card-abilities-system, Property 4: Buff Application and Removal**
 * **Feature: card-abilities-system, Property 5: Active Effect Tracking**
 * **Feature: card-abilities-system, Property 15: Buff Stacking with Refresh**
 * **Feature: card-abilities-system, Property 16: Maximum Active Effects**
 * **Validates: Requirements 4.1, 4.2, 4.3, 4.4, 10.1, 10.2, 10.3, 10.4**
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  AbilityEffect,
  StackBehavior,
  type ActiveEffect,
  type BattleState,
  type Card,
  BattleType,
  BattleStatus,
  CardType,
  Faction,
  CardRarity,
} from "@tk/shared";
import { BuffManager } from "../../services/BuffManager";

// ============================================
// Test Helpers
// ============================================

function createTestCard(overrides: Partial<Card> = {}): Card {
  return {
    id: fc.sample(fc.uuid(), 1)[0],
    name: "Test Card",
    type: CardType.SOLDIER,
    faction: Faction.NEUTRAL,
    rarity: CardRarity.COMMON,
    energyCost: 1,
    attack: 5,
    defense: 5,
    health: 10,
    morale: 5,
    abilities: [],
    era: "Mid",
    ...overrides,
  };
}

function createTestBattle(p1Cards: Card[] = []): BattleState {
  return {
    id: fc.sample(fc.uuid(), 1)[0],
    type: BattleType.CASUAL,
    status: BattleStatus.IN_PROGRESS,
    player1: {
      userId: "player1",
      username: "Player 1",
      deckId: "deck1",
      health: 30,
      energy: 10,
      hand: [],
      board: p1Cards,
      graveyard: [],
    },
    player2: {
      userId: "player2",
      username: "Player 2",
      deckId: "deck2",
      health: 30,
      energy: 10,
      hand: [],
      board: [],
      graveyard: [],
    },
    currentTurn: 1,
    turnNumber: 1,
    turnTimer: 120,
    createdAt: new Date(),
  };
}

function createActiveEffect(
  overrides: Partial<ActiveEffect> = {}
): ActiveEffect {
  return {
    id: fc.sample(fc.uuid(), 1)[0],
    sourceCardId: fc.sample(fc.uuid(), 1)[0],
    sourceAbilityId: fc.sample(fc.uuid(), 1)[0],
    effect: AbilityEffect.BUFF_ATTACK,
    value: 3,
    remainingDuration: 2,
    appliedAt: 1,
    stackBehavior: StackBehavior.REFRESH,
    ...overrides,
  };
}

// ============================================
// Property Tests
// ============================================

describe("Buff Manager - Property Tests", () => {
  /**
   * **Feature: card-abilities-system, Property 4: Buff Application and Removal**
   *
   * For any buff effect with value V and duration D applied to a card,
   * after exactly D turns the card's stats SHALL return to their original values.
   *
   * **Validates: Requirements 4.1, 4.2, 4.3**
   */
  describe("Buff Application and Removal", () => {
    it("should restore original stats after buff duration expires", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 10 }), // buff value
          fc.integer({ min: 1, max: 5 }), // duration
          fc.integer({ min: 1, max: 10 }), // original attack
          (buffValue, duration, originalAttack) => {
            const buffManager = new BuffManager();
            const card = createTestCard({ attack: originalAttack });
            const battle = createTestBattle([card]);

            const effect = createActiveEffect({
              effect: AbilityEffect.BUFF_ATTACK,
              value: buffValue,
              remainingDuration: duration,
              stackBehavior: StackBehavior.REFRESH,
            });

            buffManager.applyBuff(battle, card.id, effect);

            // Attack should be increased
            expect(card.attack).toBe(originalAttack + buffValue);

            // Process turn ends until duration expires
            for (let i = 0; i < duration; i++) {
              buffManager.processTurnEnd(battle, "player1");
            }

            // Attack should return to original
            expect(card.attack).toBe(originalAttack);
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should apply debuff and restore after expiration", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 5 }), // debuff value
          fc.integer({ min: 1, max: 5 }), // duration
          fc.integer({ min: 6, max: 10 }), // original defense (ensure > debuff)
          (debuffValue, duration, originalDefense) => {
            const buffManager = new BuffManager();
            const card = createTestCard({ defense: originalDefense });
            const battle = createTestBattle([card]);

            const effect = createActiveEffect({
              effect: AbilityEffect.DEBUFF_DEFENSE,
              value: debuffValue,
              remainingDuration: duration,
              stackBehavior: StackBehavior.REFRESH,
            });

            buffManager.applyBuff(battle, card.id, effect);

            // Defense should be decreased
            expect(card.defense).toBe(originalDefense - debuffValue);

            // Process turn ends until duration expires
            for (let i = 0; i < duration; i++) {
              buffManager.processTurnEnd(battle, "player1");
            }

            // Defense should return to original
            expect(card.defense).toBe(originalDefense);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: card-abilities-system, Property 5: Active Effect Tracking**
   *
   * For any card with active buffs/debuffs, the system SHALL maintain a list
   * of all active effects with their remaining durations.
   *
   * **Validates: Requirements 4.4**
   */
  describe("Active Effect Tracking", () => {
    it("should track all active effects on a card", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 5 }), // number of effects
          (numEffects) => {
            const buffManager = new BuffManager();
            const card = createTestCard();
            const battle = createTestBattle([card]);

            const effects: ActiveEffect[] = [];
            for (let i = 0; i < numEffects; i++) {
              const effect = createActiveEffect({
                id: fc.sample(fc.uuid(), 1)[0],
                sourceAbilityId: fc.sample(fc.uuid(), 1)[0], // Different ability IDs
                effect: AbilityEffect.BUFF_ATTACK,
                value: i + 1,
                remainingDuration: 3,
              });
              effects.push(effect);
              buffManager.applyBuff(battle, card.id, effect);
            }

            const activeEffects = buffManager.getActiveEffects(card);
            expect(activeEffects.length).toBe(numEffects);
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  /**
   * **Feature: card-abilities-system, Property 15: Buff Stacking with Refresh**
   *
   * For any buff with REFRESH stack behavior applied twice with values V1 and V2,
   * the resulting effect SHALL have value max(V1, V2) and refreshed duration.
   *
   * **Validates: Requirements 10.1, 10.2**
   */
  describe("Buff Stacking with Refresh", () => {
    it("should keep higher value and refresh duration on REFRESH behavior", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 10 }), // first value
          fc.integer({ min: 1, max: 10 }), // second value
          fc.integer({ min: 1, max: 5 }), // first duration
          fc.integer({ min: 1, max: 5 }), // second duration
          (value1, value2, duration1, duration2) => {
            const buffManager = new BuffManager();
            const card = createTestCard({ attack: 5 });
            const battle = createTestBattle([card]);

            const abilityId = fc.sample(fc.uuid(), 1)[0];

            const effect1 = createActiveEffect({
              sourceAbilityId: abilityId,
              effect: AbilityEffect.BUFF_ATTACK,
              value: value1,
              remainingDuration: duration1,
              stackBehavior: StackBehavior.REFRESH,
            });

            const effect2 = createActiveEffect({
              sourceAbilityId: abilityId,
              effect: AbilityEffect.BUFF_ATTACK,
              value: value2,
              remainingDuration: duration2,
              stackBehavior: StackBehavior.REFRESH,
            });

            buffManager.applyBuff(battle, card.id, effect1);
            buffManager.applyBuff(battle, card.id, effect2);

            const activeEffects = buffManager.getActiveEffects(card);
            expect(activeEffects.length).toBe(1);
            expect(activeEffects[0].value).toBe(Math.max(value1, value2));
            expect(activeEffects[0].remainingDuration).toBe(duration2);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: card-abilities-system, Property 16: Maximum Active Effects**
   *
   * For any unit, the number of active effects SHALL NOT exceed 5,
   * and when exceeded, the oldest effect SHALL be removed.
   *
   * **Validates: Requirements 10.3, 10.4**
   */
  describe("Maximum Active Effects", () => {
    it("should not exceed 5 active effects per unit", () => {
      const buffManager = new BuffManager();
      const card = createTestCard();
      const battle = createTestBattle([card]);

      // Apply 7 effects
      for (let i = 0; i < 7; i++) {
        const effect = createActiveEffect({
          id: fc.sample(fc.uuid(), 1)[0],
          sourceAbilityId: fc.sample(fc.uuid(), 1)[0],
          effect: AbilityEffect.BUFF_ATTACK,
          value: i + 1,
          remainingDuration: 10,
          appliedAt: i + 1,
        });
        buffManager.applyBuff(battle, card.id, effect);
      }

      const activeEffects = buffManager.getActiveEffects(card);
      expect(activeEffects.length).toBeLessThanOrEqual(5);
    });

    it("should remove oldest effect when max is exceeded", () => {
      const buffManager = new BuffManager();
      const card = createTestCard();
      const battle = createTestBattle([card]);

      const effectIds: string[] = [];

      // Apply 6 effects
      for (let i = 0; i < 6; i++) {
        const effectId = fc.sample(fc.uuid(), 1)[0];
        effectIds.push(effectId);

        const effect = createActiveEffect({
          id: effectId,
          sourceAbilityId: fc.sample(fc.uuid(), 1)[0],
          effect: AbilityEffect.BUFF_ATTACK,
          value: i + 1,
          remainingDuration: 10,
          appliedAt: i + 1,
        });
        buffManager.applyBuff(battle, card.id, effect);
      }

      const activeEffects = buffManager.getActiveEffects(card);

      // First effect (oldest) should be removed
      const hasFirstEffect = activeEffects.some((e) => e.id === effectIds[0]);
      expect(hasFirstEffect).toBe(false);

      // Last effect should be present
      const hasLastEffect = activeEffects.some((e) => e.id === effectIds[5]);
      expect(hasLastEffect).toBe(true);
    });
  });
});
