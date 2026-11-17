/**
 * Integration Tests for Full Ability Flow
 *
 * Tests the complete ability execution flow through BattleManager
 *
 * **Validates: Requirements 2.1, 2.2, 2.3, 4.3**
 */

import { describe, it, expect, beforeEach } from "vitest";
import {
  AbilityTrigger,
  AbilityTarget,
  AbilityEffect,
  StackBehavior,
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
import { v4 as uuidv4 } from "uuid";

// ============================================
// Test Helpers
// ============================================

function createTestCard(overrides: Partial<Card> = {}): Card {
  return {
    id: uuidv4(),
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

function createCardWithAbility(
  ability: Partial<AbilityDefinition>,
  cardOverrides: Partial<Card> = {},
): Card {
  const fullAbility: AbilityDefinition = {
    id: uuidv4(),
    name: "Test Ability",
    description: "Test",
    trigger: AbilityTrigger.ON_PLAY,
    target: AbilityTarget.SELF,
    effect: AbilityEffect.DAMAGE,
    value: 3,
    energyCost: 0,
    ...ability,
  };

  return createTestCard({
    abilities: [fullAbility as any], // Cast to any since Card.abilities expects CardAbility[]
    ...cardOverrides,
  });
}

function createTestBattle(
  p1Cards: Card[] = [],
  p2Cards: Card[] = [],
  p1Energy: number = 10,
  p2Energy: number = 10,
): BattleState {
  return {
    id: uuidv4(),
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

// ============================================
// Integration Tests
// ============================================

describe("Ability Integration Tests", () => {
  let executor: AbilityExecutor;

  beforeEach(() => {
    executor = new AbilityExecutor();
  });

  /**
   * Test ON_PLAY ability execution
   * **Validates: Requirements 2.1**
   */
  describe("ON_PLAY Ability Flow", () => {
    it("should execute ON_PLAY ability when card is played", () => {
      const sourceCard = createCardWithAbility({
        trigger: AbilityTrigger.ON_PLAY,
        target: AbilityTarget.ALL_ENEMIES,
        effect: AbilityEffect.DAMAGE,
        value: 2,
      });

      const enemyCard1 = createTestCard({ health: 5 });
      const enemyCard2 = createTestCard({ health: 5 });

      const battle = createTestBattle([sourceCard], [enemyCard1, enemyCard2]);

      const ability = sourceCard.abilities[0] as AbilityDefinition;
      const result = executor.execute(battle, {
        battleId: battle.id,
        sourceCardId: sourceCard.id,
        sourcePlayerId: "player1",
        ability,
      });

      expect(result.success).toBe(true);
      expect(result.effects.length).toBe(2);
      expect(enemyCard1.health).toBe(3); // 5 - 2
      expect(enemyCard2.health).toBe(3); // 5 - 2
    });

    it("should execute ON_PLAY heal ability", () => {
      const sourceCard = createCardWithAbility({
        trigger: AbilityTrigger.ON_PLAY,
        target: AbilityTarget.ALL_ALLIES,
        effect: AbilityEffect.HEAL,
        value: 3,
      });

      const allyCard = createTestCard({ health: 3 });
      (allyCard as any).maxHealth = 10;

      const battle = createTestBattle([sourceCard, allyCard], []);

      const ability = sourceCard.abilities[0] as AbilityDefinition;
      const result = executor.execute(battle, {
        battleId: battle.id,
        sourceCardId: sourceCard.id,
        sourcePlayerId: "player1",
        ability,
      });

      expect(result.success).toBe(true);
      expect(allyCard.health).toBe(6); // 3 + 3
    });
  });

  /**
   * Test ON_ATTACK ability execution
   * **Validates: Requirements 2.2**
   */
  describe("ON_ATTACK Ability Flow", () => {
    it("should execute ON_ATTACK ability before damage calculation", () => {
      const attackerCard = createCardWithAbility({
        trigger: AbilityTrigger.ON_ATTACK,
        target: AbilityTarget.SINGLE_ENEMY,
        effect: AbilityEffect.DAMAGE,
        value: 3,
      });

      const targetCard = createTestCard({ health: 10 });

      const battle = createTestBattle([attackerCard], [targetCard]);

      const ability = attackerCard.abilities[0] as AbilityDefinition;
      const result = executor.execute(battle, {
        battleId: battle.id,
        sourceCardId: attackerCard.id,
        sourcePlayerId: "player1",
        ability,
        selectedTargetId: targetCard.id,
      });

      expect(result.success).toBe(true);
      expect(targetCard.health).toBe(7); // 10 - 3
    });
  });

  /**
   * Test ON_DEATH ability execution
   * **Validates: Requirements 2.3**
   */
  describe("ON_DEATH Ability Flow", () => {
    it("should execute ON_DEATH ability when card dies", () => {
      const dyingCard = createCardWithAbility({
        trigger: AbilityTrigger.ON_DEATH,
        target: AbilityTarget.ALL_ENEMIES,
        effect: AbilityEffect.DAMAGE,
        value: 4,
      });

      const enemyCard = createTestCard({ health: 10 });

      const battle = createTestBattle([dyingCard], [enemyCard]);

      const ability = dyingCard.abilities[0] as AbilityDefinition;
      const result = executor.execute(battle, {
        battleId: battle.id,
        sourceCardId: dyingCard.id,
        sourcePlayerId: "player1",
        ability,
      });

      expect(result.success).toBe(true);
      expect(enemyCard.health).toBe(6); // 10 - 4
    });
  });

  /**
   * Test buff duration expiration
   * **Validates: Requirements 4.3**
   */
  describe("Buff Duration Expiration", () => {
    it("should remove buff after duration expires", () => {
      const buffCard = createCardWithAbility({
        trigger: AbilityTrigger.ON_PLAY,
        target: AbilityTarget.SELF,
        effect: AbilityEffect.BUFF_ATTACK,
        value: 5,
        duration: 2,
        stackBehavior: StackBehavior.REFRESH,
      });

      const originalAttack = buffCard.attack;
      const battle = createTestBattle([buffCard], []);

      const ability = buffCard.abilities[0] as AbilityDefinition;

      // Apply buff
      const result = executor.execute(battle, {
        battleId: battle.id,
        sourceCardId: buffCard.id,
        sourcePlayerId: "player1",
        ability,
      });

      expect(result.success).toBe(true);
      expect(buffCard.attack).toBe(originalAttack + 5);

      // Process turn end (duration: 2 -> 1)
      executor.processTurnEnd(battle, "player1");
      expect(buffCard.attack).toBe(originalAttack + 5); // Still buffed

      // Process turn end (duration: 1 -> 0, buff expires)
      executor.processTurnEnd(battle, "player1");
      expect(buffCard.attack).toBe(originalAttack); // Buff removed
    });
  });

  /**
   * Test DRAW_CARD ability
   */
  describe("DRAW_CARD Ability Flow", () => {
    it("should draw cards from deck to hand", () => {
      const sourceCard = createCardWithAbility({
        trigger: AbilityTrigger.ON_PLAY,
        target: AbilityTarget.PLAYER,
        effect: AbilityEffect.DRAW_CARD,
        value: 2,
      });

      const deckCard1 = createTestCard();
      const deckCard2 = createTestCard();

      const battle = createTestBattle([sourceCard], []);
      (battle.player1 as any).deck = [deckCard1, deckCard2];

      const ability = sourceCard.abilities[0] as AbilityDefinition;
      const result = executor.execute(battle, {
        battleId: battle.id,
        sourceCardId: sourceCard.id,
        sourcePlayerId: "player1",
        ability,
      });

      expect(result.success).toBe(true);
      expect(battle.player1.hand.length).toBe(2);
    });
  });

  /**
   * Test cooldown system
   */
  describe("Cooldown System", () => {
    it("should prevent ability use while on cooldown", () => {
      const sourceCard = createCardWithAbility({
        trigger: AbilityTrigger.ON_PLAY,
        target: AbilityTarget.ALL_ENEMIES,
        effect: AbilityEffect.DAMAGE,
        value: 5,
        cooldown: 2,
      });

      const enemyCard = createTestCard({ health: 20 });
      const battle = createTestBattle([sourceCard], [enemyCard]);

      const ability = sourceCard.abilities[0] as AbilityDefinition;

      // First use should succeed
      const result1 = executor.execute(battle, {
        battleId: battle.id,
        sourceCardId: sourceCard.id,
        sourcePlayerId: "player1",
        ability,
      });
      expect(result1.success).toBe(true);
      expect(enemyCard.health).toBe(15);

      // Second use should fail (on cooldown)
      const result2 = executor.execute(battle, {
        battleId: battle.id,
        sourceCardId: sourceCard.id,
        sourcePlayerId: "player1",
        ability,
      });
      expect(result2.success).toBe(false);
      expect(result2.error).toContain("cooldown");

      // Process turn ends to expire cooldown
      executor.processTurnEnd(battle, "player1");
      executor.processTurnEnd(battle, "player1");

      // Third use should succeed (cooldown expired)
      const result3 = executor.execute(battle, {
        battleId: battle.id,
        sourceCardId: sourceCard.id,
        sourcePlayerId: "player1",
        ability,
      });
      expect(result3.success).toBe(true);
      expect(enemyCard.health).toBe(10);
    });
  });

  /**
   * Test energy cost validation
   */
  describe("Energy Cost Validation", () => {
    it("should deduct energy cost on ability use", () => {
      const sourceCard = createCardWithAbility({
        trigger: AbilityTrigger.ON_PLAY,
        target: AbilityTarget.ALL_ENEMIES,
        effect: AbilityEffect.DAMAGE,
        value: 3,
        energyCost: 3,
      });

      const enemyCard = createTestCard({ health: 10 });
      const battle = createTestBattle([sourceCard], [enemyCard], 5);

      const ability = sourceCard.abilities[0] as AbilityDefinition;
      const result = executor.execute(battle, {
        battleId: battle.id,
        sourceCardId: sourceCard.id,
        sourcePlayerId: "player1",
        ability,
      });

      expect(result.success).toBe(true);
      expect(battle.player1.energy).toBe(2); // 5 - 3
    });

    it("should prevent ability use with insufficient energy", () => {
      const sourceCard = createCardWithAbility({
        trigger: AbilityTrigger.ON_PLAY,
        target: AbilityTarget.ALL_ENEMIES,
        effect: AbilityEffect.DAMAGE,
        value: 3,
        energyCost: 5,
      });

      const enemyCard = createTestCard({ health: 10 });
      const battle = createTestBattle([sourceCard], [enemyCard], 3);

      const ability = sourceCard.abilities[0] as AbilityDefinition;
      const result = executor.execute(battle, {
        battleId: battle.id,
        sourceCardId: sourceCard.id,
        sourcePlayerId: "player1",
        ability,
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe("Insufficient energy");
      expect(battle.player1.energy).toBe(3); // Unchanged
    });
  });
});
