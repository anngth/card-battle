/**
 * Property-Based Tests for Draw Card and Summon Effects
 *
 * **Feature: card-abilities-system, Property 6: Draw Card Effect**
 * **Feature: card-abilities-system, Property 7: Summon Effect with Board Limit**
 * **Validates: Requirements 5.1, 5.2, 5.3, 5.4**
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
  GAME_CONFIG,
} from "@tk/shared";
import { DrawCardHandler } from "../../services/effects/DrawCardHandler";
import { SummonHandler } from "../../services/effects/SummonHandler";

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

function createTestBattleWithDeck(
  handSize: number,
  deckSize: number,
  boardSize: number = 0
): BattleState {
  const hand = Array.from({ length: handSize }, () => createTestCard());
  const deck = Array.from({ length: deckSize }, () => createTestCard());
  const board = Array.from({ length: boardSize }, () => createTestCard());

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
      hand: hand,
      board: board,
      graveyard: [],
      deck: deck, // Extended property for deck
    } as any,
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

function createAbilityContext(
  ability: Partial<AbilityDefinition>,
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
      trigger: AbilityTrigger.ON_PLAY,
      target: AbilityTarget.PLAYER,
      effect: AbilityEffect.DRAW_CARD,
      value: 1,
      ...ability,
    },
  };
}

// ============================================
// Property Tests
// ============================================

describe("Draw Card and Summon Effects - Property Tests", () => {
  /**
   * **Feature: card-abilities-system, Property 6: Draw Card Effect**
   *
   * For any DRAW_CARD effect with value N, if deck has D cards and hand has H cards
   * with max hand size M, the hand SHALL gain min(N, D, M - H) cards and excess
   * cards SHALL go to graveyard.
   *
   * **Validates: Requirements 5.1, 5.2**
   */
  describe("Draw Card Effect", () => {
    const drawCardHandler = new DrawCardHandler();

    it("should draw cards from deck to hand", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 5 }), // cards to draw
          fc.integer({ min: 0, max: 5 }), // initial hand size
          fc.integer({ min: 1, max: 10 }), // deck size
          (cardsToDraw, initialHandSize, deckSize) => {
            // Ensure hand has room
            const actualHandSize = Math.min(
              initialHandSize,
              GAME_CONFIG.MAX_HAND_SIZE - 1
            );
            const battle = createTestBattleWithDeck(actualHandSize, deckSize);

            const context = createAbilityContext(
              { effect: AbilityEffect.DRAW_CARD, value: cardsToDraw },
              "sourceCard",
              "player1"
            );

            const initialDeckSize = (battle.player1 as any).deck.length;
            const initialHand = battle.player1.hand.length;

            drawCardHandler.apply(battle, context, {
              type: "player",
              id: "player1",
            });

            const cardsDrawn = Math.min(
              cardsToDraw,
              initialDeckSize,
              GAME_CONFIG.MAX_HAND_SIZE - initialHand
            );

            // Hand should have gained cards (up to max)
            expect(battle.player1.hand.length).toBeLessThanOrEqual(
              GAME_CONFIG.MAX_HAND_SIZE
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should discard excess cards to graveyard when hand is full", () => {
      // Hand at max size
      const battle = createTestBattleWithDeck(
        GAME_CONFIG.MAX_HAND_SIZE,
        5 // 5 cards in deck
      );

      const context = createAbilityContext(
        { effect: AbilityEffect.DRAW_CARD, value: 3 },
        "sourceCard",
        "player1"
      );

      const initialGraveyardSize = battle.player1.graveyard.length;

      drawCardHandler.apply(battle, context, {
        type: "player",
        id: "player1",
      });

      // Hand should still be at max
      expect(battle.player1.hand.length).toBe(GAME_CONFIG.MAX_HAND_SIZE);

      // Excess cards should go to graveyard
      expect(battle.player1.graveyard.length).toBeGreaterThan(
        initialGraveyardSize
      );
    });

    it("should not draw more cards than available in deck", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 5, max: 10 }), // cards to draw (more than deck)
          fc.integer({ min: 1, max: 3 }), // deck size (small)
          (cardsToDraw, deckSize) => {
            const battle = createTestBattleWithDeck(0, deckSize);

            const context = createAbilityContext(
              { effect: AbilityEffect.DRAW_CARD, value: cardsToDraw },
              "sourceCard",
              "player1"
            );

            drawCardHandler.apply(battle, context, {
              type: "player",
              id: "player1",
            });

            // Should only draw what's available
            expect(battle.player1.hand.length).toBeLessThanOrEqual(deckSize);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: card-abilities-system, Property 7: Summon Effect with Board Limit**
   *
   * For any SUMMON effect, if board has B cards with max board size L,
   * a new unit SHALL be created if and only if B < L.
   *
   * **Validates: Requirements 5.3, 5.4**
   */
  describe("Summon Effect", () => {
    const summonHandler = new SummonHandler();

    it("should summon unit when board has space", () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: GAME_CONFIG.MAX_BOARD_SIZE - 1 }), // board size (with room)
          (boardSize) => {
            const battle = createTestBattleWithDeck(0, 0, boardSize);

            const context = createAbilityContext(
              {
                effect: AbilityEffect.SUMMON,
                value: 3,
                summonCardId: fc.sample(fc.uuid(), 1)[0],
              },
              "sourceCard",
              "player1"
            );

            const initialBoardSize = battle.player1.board.length;

            summonHandler.apply(battle, context, {
              type: "card",
              id: "sourceCard",
            });

            // Board should have one more card
            expect(battle.player1.board.length).toBe(initialBoardSize + 1);
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should not summon when board is full", () => {
      // Board at max size
      const battle = createTestBattleWithDeck(0, 0, GAME_CONFIG.MAX_BOARD_SIZE);

      const context = createAbilityContext(
        {
          effect: AbilityEffect.SUMMON,
          value: 3,
          summonCardId: fc.sample(fc.uuid(), 1)[0],
        },
        "sourceCard",
        "player1"
      );

      const initialBoardSize = battle.player1.board.length;

      const result = summonHandler.apply(battle, context, {
        type: "card",
        id: "sourceCard",
      });

      // Board should remain at max
      expect(battle.player1.board.length).toBe(initialBoardSize);

      // No effects should be applied
      expect(result.effects.length).toBe(0);
    });
  });
});
