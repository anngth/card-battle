/**
 * Property-Based Tests for Ability Executor
 *
 * **Feature: card-abilities-system, Property 8: Energy Cost Deduction**
 * **Feature: card-abilities-system, Property 9: Insufficient Energy Prevention**
 * **Feature: card-abilities-system, Property 10: Target Validation**
 * **Feature: card-abilities-system, Property 11: ALL_ENEMIES Target Resolution**
 * **Validates: Requirements 2.6, 6.1, 6.2, 6.3, 6.4**
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  AbilityTrigger,
  AbilityTarget,
  AbilityEffect,
  type AbilityContext,
  type AbilityDefinition,
  type BattleState,
  type Card,
  BattleType,
  BattleStatus,
  CardType,
  Faction,
  CardRarity,
} from "@tk/shared";
import { AbilityExecutor } from "../../services/AbilityExecutor";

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
  p2Cards: Card[] = [],
  p1Energy: number = 10,
  p2Energy: number = 10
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
      energy: p1Energy,
      hand: [],
      board: p1Cards,
      graveyard: [],
    },
    player2: {
      userId: "player2",
      username: "Player 2",
      deckId: "deck2",
      health: 30,
      energy: p2Energy,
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

describe("Ability Executor - Property Tests", () => {
  /**
   * **Feature: card-abilities-system, Property 8: Energy Cost Deduction**
   *
   * For any ability with energy cost C executed by a player with energy E
   * where E >= C, the player's resulting energy SHALL equal E - C.
   *
   * **Validates: Requirements 6.1**
   */
  describe("Energy Cost Deduction", () => {
    it("should deduct energy cost when player has sufficient energy", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 10 }), // energy cost
          fc.integer({ min: 1, max: 10 }), // player energy (will be adjusted)
          (energyCost, baseEnergy) => {
            const playerEnergy = Math.max(energyCost, baseEnergy); // Ensure enough energy
            const executor = new AbilityExecutor();

            const sourceCard = createTestCard();
            const targetCard = createTestCard();
            const battle = createTestBattle(
              [sourceCard],
              [targetCard],
              playerEnergy
            );

            const context = createAbilityContext(
              {
                effect: AbilityEffect.DAMAGE,
                target: AbilityTarget.SINGLE_ENEMY,
                energyCost: energyCost,
                value: 1,
              },
              sourceCard.id,
              "player1",
              targetCard.id
            );

            const result = executor.execute(battle, context);

            expect(result.success).toBe(true);
            expect(battle.player1.energy).toBe(playerEnergy - energyCost);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: card-abilities-system, Property 9: Insufficient Energy Prevention**
   *
   * For any ability with energy cost C attempted by a player with energy E
   * where E < C, the ability SHALL NOT execute and player energy SHALL remain E.
   *
   * **Validates: Requirements 6.2**
   */
  describe("Insufficient Energy Prevention", () => {
    it("should prevent ability execution when player lacks energy", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 2, max: 10 }), // energy cost
          fc.integer({ min: 0, max: 9 }), // player energy (will be adjusted)
          (energyCost, baseEnergy) => {
            const playerEnergy = Math.min(energyCost - 1, baseEnergy); // Ensure not enough energy
            const executor = new AbilityExecutor();

            const sourceCard = createTestCard();
            const targetCard = createTestCard();
            const battle = createTestBattle(
              [sourceCard],
              [targetCard],
              playerEnergy
            );

            const context = createAbilityContext(
              {
                effect: AbilityEffect.DAMAGE,
                target: AbilityTarget.SINGLE_ENEMY,
                energyCost: energyCost,
                value: 1,
              },
              sourceCard.id,
              "player1",
              targetCard.id
            );

            const result = executor.execute(battle, context);

            expect(result.success).toBe(false);
            expect(result.error).toBe("Insufficient energy");
            expect(battle.player1.energy).toBe(playerEnergy); // Energy unchanged
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: card-abilities-system, Property 10: Target Validation**
   *
   * For any ability execution, if the selected target is invalid (not on board)
   * or dead (health <= 0), the ability SHALL NOT execute.
   *
   * **Validates: Requirements 6.3, 6.4**
   */
  describe("Target Validation", () => {
    it("should reject ability when target is not on board", () => {
      const executor = new AbilityExecutor();

      const sourceCard = createTestCard();
      const battle = createTestBattle([sourceCard], []); // No enemy cards

      const context = createAbilityContext(
        {
          effect: AbilityEffect.DAMAGE,
          target: AbilityTarget.SINGLE_ENEMY,
          value: 1,
        },
        sourceCard.id,
        "player1",
        "non-existent-card-id"
      );

      const result = executor.execute(battle, context);

      expect(result.success).toBe(false);
      expect(result.error).toBe("Invalid target");
    });

    it("should reject ability when target is dead", () => {
      const executor = new AbilityExecutor();

      const sourceCard = createTestCard();
      const deadCard = createTestCard({ health: 0 });
      const battle = createTestBattle([sourceCard], [deadCard]);

      const context = createAbilityContext(
        {
          effect: AbilityEffect.DAMAGE,
          target: AbilityTarget.SINGLE_ENEMY,
          value: 1,
        },
        sourceCard.id,
        "player1",
        deadCard.id
      );

      const result = executor.execute(battle, context);

      expect(result.success).toBe(false);
      expect(result.error).toBe("Target is dead");
    });

    it("should reject ability when no target selected for single-target ability", () => {
      const executor = new AbilityExecutor();

      const sourceCard = createTestCard();
      const targetCard = createTestCard();
      const battle = createTestBattle([sourceCard], [targetCard]);

      const context = createAbilityContext(
        {
          effect: AbilityEffect.DAMAGE,
          target: AbilityTarget.SINGLE_ENEMY,
          value: 1,
        },
        sourceCard.id,
        "player1"
        // No selectedTargetId
      );

      const result = executor.execute(battle, context);

      expect(result.success).toBe(false);
      expect(result.error).toBe("Target selection required");
    });
  });

  /**
   * **Feature: card-abilities-system, Property 11: ALL_ENEMIES Target Resolution**
   *
   * For any ability with ALL_ENEMIES target, the effect SHALL be applied
   * to exactly all enemy units currently on the board.
   *
   * **Validates: Requirements 2.6**
   */
  describe("ALL_ENEMIES Target Resolution", () => {
    it("should apply effect to all enemy units on board", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 7 }), // number of enemy cards
          fc.integer({ min: 1, max: 10 }), // damage value
          (numEnemies, damageValue) => {
            const executor = new AbilityExecutor();

            const sourceCard = createTestCard();
            const enemyCards = Array.from({ length: numEnemies }, () =>
              createTestCard({ health: 10 })
            );
            const battle = createTestBattle([sourceCard], enemyCards);

            const context = createAbilityContext(
              {
                effect: AbilityEffect.DAMAGE,
                target: AbilityTarget.ALL_ENEMIES,
                value: damageValue,
              },
              sourceCard.id,
              "player1"
            );

            const result = executor.execute(battle, context);

            expect(result.success).toBe(true);
            expect(result.effects.length).toBe(numEnemies);

            // All enemy cards should have taken damage
            for (const card of battle.player2.board) {
              expect(card.health).toBe(Math.max(0, 10 - damageValue));
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should not affect ally units when targeting ALL_ENEMIES", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 7 }), // number of ally cards
          fc.integer({ min: 1, max: 7 }), // number of enemy cards
          fc.integer({ min: 1, max: 10 }), // damage value
          (numAllies, numEnemies, damageValue) => {
            const executor = new AbilityExecutor();

            const sourceCard = createTestCard();
            const allyCards = Array.from({ length: numAllies }, () =>
              createTestCard({ health: 10 })
            );
            const enemyCards = Array.from({ length: numEnemies }, () =>
              createTestCard({ health: 10 })
            );
            const battle = createTestBattle(
              [sourceCard, ...allyCards],
              enemyCards
            );

            const context = createAbilityContext(
              {
                effect: AbilityEffect.DAMAGE,
                target: AbilityTarget.ALL_ENEMIES,
                value: damageValue,
              },
              sourceCard.id,
              "player1"
            );

            executor.execute(battle, context);

            // Ally cards should be unaffected (except source card)
            for (const card of allyCards) {
              expect(card.health).toBe(10);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
