/**
 * Ability Executor Service
 * Main service for executing card abilities
 *
 * **Validates: Requirements 2.1-2.6, 6.1-6.4, 11.1-11.4**
 */

import {
  AbilityContext,
  AbilityResult,
  AbilityEffect,
  AbilityTarget,
  AbilityTrigger,
  Target,
  QueuedAbility,
  TRIGGER_PRIORITY,
  requiresTargetSelection,
  BattleState,
  AppliedEffect,
  StateChange,
} from "@tk/shared";
import {
  createEffectHandlerRegistry,
  EffectHandler,
  findCard,
  findPlayer,
} from "./effects";
import { BuffManager } from "./BuffManager";
import { CooldownManager } from "./CooldownManager";

export class AbilityExecutor {
  private effectHandlers: Map<AbilityEffect, EffectHandler>;
  private buffManager: BuffManager;
  private cooldownManager: CooldownManager;
  private abilityQueue: QueuedAbility[] = [];

  constructor() {
    this.effectHandlers = createEffectHandlerRegistry();
    this.buffManager = new BuffManager();
    this.cooldownManager = new CooldownManager();
  }

  /**
   * Execute an ability in the given battle context
   */
  execute(battle: BattleState, context: AbilityContext): AbilityResult {
    // 1. Validate ability execution
    const validation = this.validateExecution(battle, context);
    if (!validation.valid) {
      return {
        success: false,
        error: validation.error,
        effects: [],
        stateChanges: [],
      };
    }

    // 2. Check cooldown
    if (context.ability.cooldown && context.ability.cooldown > 0) {
      if (
        this.cooldownManager.isOnCooldown(
          context.sourceCardId,
          context.ability.id
        )
      ) {
        const remaining = this.cooldownManager.getRemainingCooldown(
          context.sourceCardId,
          context.ability.id
        );
        return {
          success: false,
          error: `Ability on cooldown (${remaining} turns remaining)`,
          effects: [],
          stateChanges: [],
        };
      }
    }

    // 3. Deduct energy cost if any
    if (context.ability.energyCost && context.ability.energyCost > 0) {
      const player = findPlayer(battle, context.sourcePlayerId);
      if (player) {
        player.energy -= context.ability.energyCost;
      }
    }

    // 4. Resolve targets
    const targets = this.resolveTargets(battle, context);

    // 5. Execute effect on each target
    const effects: AppliedEffect[] = [];
    const stateChanges: StateChange[] = [];

    const handler = this.effectHandlers.get(context.ability.effect);
    if (!handler) {
      return {
        success: false,
        error: "Unknown effect type",
        effects: [],
        stateChanges: [],
      };
    }

    for (const target of targets) {
      const result = handler.apply(battle, context, target);
      effects.push(...result.effects);
      stateChanges.push(...result.stateChanges);
    }

    // 6. Start cooldown if ability has one
    if (context.ability.cooldown && context.ability.cooldown > 0) {
      this.cooldownManager.startCooldown(
        context.sourceCardId,
        context.ability.id,
        context.ability.cooldown
      );
    }

    // 7. Process deaths and queue ON_DEATH abilities
    this.processDeaths(battle, stateChanges);

    return { success: true, effects, stateChanges };
  }

  /**
   * Validate ability can be executed
   */
  private validateExecution(
    battle: BattleState,
    context: AbilityContext
  ): { valid: boolean; error?: string } {
    const player = findPlayer(battle, context.sourcePlayerId);
    if (!player) {
      return { valid: false, error: "Player not found" };
    }

    // Check energy
    if (
      context.ability.energyCost &&
      player.energy < context.ability.energyCost
    ) {
      return { valid: false, error: "Insufficient energy" };
    }

    // Check target validity for single target abilities
    if (requiresTargetSelection(context.ability.target)) {
      if (!context.selectedTargetId) {
        return { valid: false, error: "Target selection required" };
      }

      const target = findCard(battle, context.selectedTargetId);
      if (!target) {
        return { valid: false, error: "Invalid target" };
      }
      if (target.health <= 0) {
        return { valid: false, error: "Target is dead" };
      }
    }

    return { valid: true };
  }

  /**
   * Resolve all targets for an ability
   */
  resolveTargets(battle: BattleState, context: AbilityContext): Target[] {
    const isPlayer1 = battle.player1.userId === context.sourcePlayerId;
    const currentPlayer = isPlayer1 ? battle.player1 : battle.player2;
    const opponent = isPlayer1 ? battle.player2 : battle.player1;

    switch (context.ability.target) {
      case AbilityTarget.SELF:
        return [{ type: "card", id: context.sourceCardId }];

      case AbilityTarget.SINGLE_ALLY:
      case AbilityTarget.SINGLE_ENEMY:
        if (context.selectedTargetId) {
          return [{ type: "card", id: context.selectedTargetId }];
        }
        return [];

      case AbilityTarget.ALL_ALLIES:
        return currentPlayer.board
          .filter((c) => c.health > 0)
          .map((c) => ({ type: "card" as const, id: c.id }));

      case AbilityTarget.ALL_ENEMIES:
        return opponent.board
          .filter((c) => c.health > 0)
          .map((c) => ({ type: "card" as const, id: c.id }));

      case AbilityTarget.ALL_UNITS:
        return [
          ...currentPlayer.board
            .filter((c) => c.health > 0)
            .map((c) => ({ type: "card" as const, id: c.id })),
          ...opponent.board
            .filter((c) => c.health > 0)
            .map((c) => ({ type: "card" as const, id: c.id })),
        ];

      case AbilityTarget.PLAYER:
        return [{ type: "player", id: context.sourcePlayerId }];

      case AbilityTarget.ENEMY_PLAYER:
        return [{ type: "player", id: opponent.userId }];

      default:
        return [];
    }
  }

  /**
   * Process deaths from state changes
   */
  private processDeaths(
    battle: BattleState,
    stateChanges: StateChange[]
  ): void {
    const deaths = stateChanges.filter((sc) => sc.type === "death");

    for (const death of deaths) {
      // Find and remove dead card from board
      const card = findCard(battle, death.targetId);
      if (!card) continue;

      // Queue ON_DEATH abilities
      const abilities = card.abilities || [];
      for (const ability of abilities) {
        // Check if ability has ON_DEATH trigger (would need to parse effect JSON)
        // For now, skip this as abilities are stored differently
      }

      // Move card to graveyard
      const p1Index = battle.player1.board.findIndex(
        (c) => c.id === death.targetId
      );
      if (p1Index > -1) {
        const [deadCard] = battle.player1.board.splice(p1Index, 1);
        battle.player1.graveyard.push(deadCard);
      }

      const p2Index = battle.player2.board.findIndex(
        (c) => c.id === death.targetId
      );
      if (p2Index > -1) {
        const [deadCard] = battle.player2.board.splice(p2Index, 1);
        battle.player2.graveyard.push(deadCard);
      }

      // Remove cooldowns for dead card
      this.cooldownManager.removeCardCooldowns(death.targetId);
    }
  }

  /**
   * Queue an ability for execution
   */
  queueAbility(
    context: AbilityContext,
    triggerType: AbilityTrigger,
    turnNumber: number
  ): void {
    const priority = context.ability.priority ?? TRIGGER_PRIORITY[triggerType];

    this.abilityQueue.push({
      context,
      priority,
      triggeredAt: turnNumber,
      triggerType,
    });

    // Sort queue by priority (higher first)
    this.abilityQueue.sort((a, b) => b.priority - a.priority);
  }

  /**
   * Process all queued abilities
   */
  processQueue(battle: BattleState): AbilityResult[] {
    const results: AbilityResult[] = [];

    while (this.abilityQueue.length > 0) {
      const queued = this.abilityQueue.shift()!;
      const result = this.execute(battle, queued.context);
      results.push(result);
    }

    return results;
  }

  /**
   * Process turn end
   */
  processTurnEnd(battle: BattleState, playerId: string): void {
    this.buffManager.processTurnEnd(battle, playerId);
    this.cooldownManager.processTurnEnd();
  }

  /**
   * Get buff manager instance
   */
  getBuffManager(): BuffManager {
    return this.buffManager;
  }

  /**
   * Get cooldown manager instance
   */
  getCooldownManager(): CooldownManager {
    return this.cooldownManager;
  }
}
