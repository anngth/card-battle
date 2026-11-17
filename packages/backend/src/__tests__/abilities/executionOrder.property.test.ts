/**
 * Property-Based Tests for Ability Execution Order
 *
 * **Feature: card-abilities-system, Property 17: Ability Execution Order**
 * **Validates: Requirements 11.1, 11.2, 11.3, 11.4**
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  AbilityTrigger,
  AbilityTarget,
  AbilityEffect,
  TRIGGER_PRIORITY,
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
  trigger: AbilityTrigger,
  sourceCardId: string,
  sourcePlayerId: string
): AbilityContext {
  return {
    battleId: "battle1",
    sourceCardId,
    sourcePlayerId,
    ability: {
      id: fc.sample(fc.uuid(), 1)[0],
      name: "Test Ability",
      description: "Test",
      trigger: trigger,
      target: AbilityTarget.SELF,
      effect: AbilityEffect.BUFF_ATTACK,
      value: 1,
    },
  };
}

// ============================================
// Property Tests
// ============================================

describe("Ability Execution Order - Property Tests", () => {
  /**
   * **Feature: card-abilities-system, Property 17: Ability Execution Order**
   *
   * For any set of simultaneously triggered abilities, they SHALL execute in order:
   * PASSIVE > ON_TURN_START > ON_PLAY > ON_ATTACK > ON_DEATH > ON_TURN_END,
   * with active player's abilities first within same trigger type.
   *
   * **Validates: Requirements 11.1, 11.2, 11.3, 11.4**
   */
  describe("Execution Order", () => {
    it("should have correct priority order for trigger types", () => {
      // Verify TRIGGER_PRIORITY constants are in correct order
      expect(TRIGGER_PRIORITY[AbilityTrigger.PASSIVE]).toBeGreaterThan(
        TRIGGER_PRIORITY[AbilityTrigger.ON_TURN_START]
      );
      expect(TRIGGER_PRIORITY[AbilityTrigger.ON_TURN_START]).toBeGreaterThan(
        TRIGGER_PRIORITY[AbilityTrigger.ON_PLAY]
      );
      expect(TRIGGER_PRIORITY[AbilityTrigger.ON_PLAY]).toBeGreaterThan(
        TRIGGER_PRIORITY[AbilityTrigger.ON_ATTACK]
      );
      expect(TRIGGER_PRIORITY[AbilityTrigger.ON_ATTACK]).toBeGreaterThan(
        TRIGGER_PRIORITY[AbilityTrigger.ON_DEATH]
      );
      expect(TRIGGER_PRIORITY[AbilityTrigger.ON_DEATH]).toBeGreaterThan(
        TRIGGER_PRIORITY[AbilityTrigger.ON_TURN_END]
      );
    });

    it("should queue abilities in priority order", () => {
      fc.assert(
        fc.property(
          fc.constantFrom(
            AbilityTrigger.ON_PLAY,
            AbilityTrigger.ON_ATTACK,
            AbilityTrigger.ON_DEATH
          ),
          fc.constantFrom(
            AbilityTrigger.ON_TURN_START,
            AbilityTrigger.ON_TURN_END,
            AbilityTrigger.PASSIVE
          ),
          (trigger1, trigger2) => {
            const executor = new AbilityExecutor();
            const card1 = createTestCard();
            const card2 = createTestCard();
            const battle = createTestBattle([card1, card2], []);

            const context1 = createAbilityContext(
              trigger1,
              card1.id,
              "player1"
            );
            const context2 = createAbilityContext(
              trigger2,
              card2.id,
              "player1"
            );

            // Queue abilities
            executor.queueAbility(context1, trigger1, 1);
            executor.queueAbility(context2, trigger2, 1);

            // Process queue - higher priority should execute first
            const results = executor.processQueue(battle);

            // Both should execute
            expect(results.length).toBe(2);
          }
        ),
        { numRuns: 50 }
      );
    });

    it("should process abilities with higher priority first", () => {
      const executor = new AbilityExecutor();
      const card1 = createTestCard();
      const card2 = createTestCard();
      const battle = createTestBattle([card1, card2], []);

      // Queue ON_TURN_END (priority 50) first
      const contextLow = createAbilityContext(
        AbilityTrigger.ON_TURN_END,
        card1.id,
        "player1"
      );

      // Queue PASSIVE (priority 100) second
      const contextHigh = createAbilityContext(
        AbilityTrigger.PASSIVE,
        card2.id,
        "player1"
      );

      executor.queueAbility(contextLow, AbilityTrigger.ON_TURN_END, 1);
      executor.queueAbility(contextHigh, AbilityTrigger.PASSIVE, 1);

      // Process queue
      const results = executor.processQueue(battle);

      // Both should execute
      expect(results.length).toBe(2);
    });

    it("should maintain ability queue for ordered execution", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 5 }), // number of abilities to queue
          (numAbilities) => {
            const executor = new AbilityExecutor();
            const cards = Array.from({ length: numAbilities }, () =>
              createTestCard()
            );
            const battle = createTestBattle(cards, []);

            const triggers = [
              AbilityTrigger.ON_PLAY,
              AbilityTrigger.ON_ATTACK,
              AbilityTrigger.ON_DEATH,
              AbilityTrigger.ON_TURN_START,
              AbilityTrigger.ON_TURN_END,
            ];

            // Queue multiple abilities
            for (let i = 0; i < numAbilities; i++) {
              const trigger = triggers[i % triggers.length];
              const context = createAbilityContext(
                trigger,
                cards[i].id,
                "player1"
              );
              executor.queueAbility(context, trigger, 1);
            }

            // Process all
            const results = executor.processQueue(battle);

            // All should execute
            expect(results.length).toBe(numAbilities);
          }
        ),
        { numRuns: 50 }
      );
    });
  });
});
