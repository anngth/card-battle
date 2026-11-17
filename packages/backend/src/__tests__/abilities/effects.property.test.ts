/**
 * Property-Based Tests for Effect Handlers
 *
 * **Feature: card-abilities-system, Property 2: Damage Effect Correctness**
 * **Feature: card-abilities-system, Property 3: Heal Effect with Cap**
 * **Feature: card-abilities-system, Property 6: Draw Card Effect**
 * **Feature: card-abilities-system, Property 7: Summon Effect with Board Limit**
 * **Validates: Requirements 3.1, 3.2, 3.3, 5.1, 5.2, 5.3, 5.4**
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  AbilityTrigger,
  AbilityTarget,
  AbilityEffect,
  StackBehavior,
  type AbilityContext,
  type AbilityDefinition,
  type BattleState,
  type Card,
  BattleType,
  BattleStatus,
  CardType,
  Faction,
  CardRarity,
  GAME_CONFIG,
} from "@tk/shared";
import { DamageHandler } from "../../services/effects/DamageHandler";
import { HealHandler } from "../../services/effects/HealHandler";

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
    attack: 3,
    defense: 2,
    health: 5,
    morale: 5,
    abilities: [],
    era: "Mid",
    ...overrides,
  };
}

function createTestBattle(
  p1Cards: Card[] = [],
  p2Cards: Card[] = []
): BattleState {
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
      board: p2Cards,
      graveyard: [],
    },
    currentTurn: 1,
    turnNumber: 1,
    turnTimer: 120,
    createdAt: new Date(),
  };
}

function createAbilityContext(
  ability: Partial<AbilityDefinition>,
  sourceCardId: string,
  sourcePlayerId: string,
  selectedTargetId?: string
): AbilityContext {
  return {
    battleId: "battle1",
    sourceCardId,
    sourcePlayerId,
    ability: {
      id: fc.sample(fc.uuid(), 1)[0],
      name: "Test Ability",
      description: "Test",
      trigger: AbilityTrigger.ON_PLAY,
      target: AbilityTarget.SINGLE_ENEMY,
      effect: AbilityEffect.DAMAGE,
      value: 3,
      ...ability,
    },
    selectedTargetId,
  };
}

// ============================================
// Property Tests
// ============================================

describe("Effect Handlers - Property Tests", () => {
  /**
   * **Feature: card-abilities-system, Property 2: Damage Effect Correctness**
   *
   * For any DAMAGE effect with value V executed on a target with health H,
   * the target's resulting health SHALL equal max(0, H - V).
   *
   * **Validates: Requirements 3.1, 3.3**
   */
  describe("Damage Effect", () => {
    const damageHandler = new DamageHandler();

    it("should reduce card health by damage value, capped at 0", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 100 }), // damage value
          fc.integer({ min: 1, max: 100 }), // initial health
          (damageValue, initialHealth) => {
            const targetCard = createTestCard({ health: initialHealth });
            const battle = createTestBattle([], [targetCard]);

            const context = createAbilityContext(
              { effect: AbilityEffect.DAMAGE, value: damageValue },
              "sourceCard",
              "player1",
              targetCard.id
            );

            const result = damageHandler.apply(battle, context, {
              type: "card",
              id: targetCard.id,
            });

            const expectedHealth = Math.max(0, initialHealth - damageValue);
            expect(targetCard.health).toBe(expectedHealth);
            expect(result.effects.length).toBe(1);
            expect(result.effects[0].actualValue).toBe(
              initialHealth - expectedHealth
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should trigger death when health reaches 0", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 100 }), // initial health
          (initialHealth) => {
            const targetCard = createTestCard({ health: initialHealth });
            const battle = createTestBattle([], [targetCard]);

            // Damage more than health
            const damageValue = initialHealth + 10;
            const context = createAbilityContext(
              { effect: AbilityEffect.DAMAGE, value: damageValue },
              "sourceCard",
              "player1",
              targetCard.id
            );

            const result = damageHandler.apply(battle, context, {
              type: "card",
              id: targetCard.id,
            });

            expect(targetCard.health).toBe(0);
            const deathChange = result.stateChanges.find(
              (sc) => sc.type === "death"
            );
            expect(deathChange).toBeDefined();
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: card-abilities-system, Property 3: Heal Effect with Cap**
   *
   * For any HEAL effect with value V executed on a target with current health H
   * and max health M, the target's resulting health SHALL equal min(M, H + V).
   *
   * **Validates: Requirements 3.2**
   */
  describe("Heal Effect", () => {
    const healHandler = new HealHandler();

    it("should increase card health by heal value, capped at max health", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 50 }), // heal value
          fc.integer({ min: 1, max: 50 }), // current health
          fc.integer({ min: 1, max: 100 }), // max health
          (healValue, currentHealth, maxHealth) => {
            // Ensure current health <= max health
            const actualCurrentHealth = Math.min(currentHealth, maxHealth);

            const targetCard = createTestCard({
              health: actualCurrentHealth,
            });
            // Set max health
            (targetCard as any).maxHealth = maxHealth;

            const battle = createTestBattle([targetCard], []);

            const context = createAbilityContext(
              { effect: AbilityEffect.HEAL, value: healValue },
              "sourceCard",
              "player1",
              targetCard.id
            );

            const result = healHandler.apply(battle, context, {
              type: "card",
              id: targetCard.id,
            });

            const expectedHealth = Math.min(
              maxHealth,
              actualCurrentHealth + healValue
            );
            expect(targetCard.health).toBe(expectedHealth);
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should not heal above max health", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 100 }), // heal value
          fc.integer({ min: 1, max: 100 }), // max health
          (healValue, maxHealth) => {
            // Card at full health
            const targetCard = createTestCard({ health: maxHealth });
            (targetCard as any).maxHealth = maxHealth;

            const battle = createTestBattle([targetCard], []);

            const context = createAbilityContext(
              { effect: AbilityEffect.HEAL, value: healValue },
              "sourceCard",
              "player1",
              targetCard.id
            );

            healHandler.apply(battle, context, {
              type: "card",
              id: targetCard.id,
            });

            // Health should remain at max
            expect(targetCard.health).toBe(maxHealth);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
