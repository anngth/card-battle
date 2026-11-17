/**
 * Heal Effect Handler
 * Handles HEAL ability effects
 *
 * **Validates: Requirements 3.2**
 */

import { AbilityContext, AbilityEffect, Target } from "@tk/shared";
import { BattleState } from "@tk/shared";
import {
  EffectHandler,
  EffectHandlerResult,
  findCard,
  findPlayer,
  getMaxHealth,
} from "./types";

export class HealHandler implements EffectHandler {
  apply(
    battle: BattleState,
    context: AbilityContext,
    target: Target
  ): EffectHandlerResult {
    const effects: EffectHandlerResult["effects"] = [];
    const stateChanges: EffectHandlerResult["stateChanges"] = [];

    if (target.type === "card") {
      const card = findCard(battle, target.id);
      if (card && card.health > 0) {
        const maxHealth = getMaxHealth(card);
        const oldHealth = card.health;
        const healAmount = Math.min(
          context.ability.value,
          maxHealth - card.health
        );
        card.health = Math.min(maxHealth, card.health + context.ability.value);

        effects.push({
          targetId: target.id,
          targetType: "card",
          effect: AbilityEffect.HEAL,
          value: context.ability.value,
          actualValue: healAmount,
        });

        stateChanges.push({
          type: "health",
          targetId: target.id,
          oldValue: oldHealth,
          newValue: card.health,
        });
      }
    } else if (target.type === "player") {
      const player = findPlayer(battle, target.id);
      if (player) {
        const maxHealth = 30; // GAME_CONFIG.MAX_HEALTH
        const oldHealth = player.health;
        const healAmount = Math.min(
          context.ability.value,
          maxHealth - player.health
        );
        player.health = Math.min(
          maxHealth,
          player.health + context.ability.value
        );

        effects.push({
          targetId: target.id,
          targetType: "player",
          effect: AbilityEffect.HEAL,
          value: context.ability.value,
          actualValue: healAmount,
        });

        stateChanges.push({
          type: "health",
          targetId: target.id,
          oldValue: oldHealth,
          newValue: player.health,
        });
      }
    }

    return { effects, stateChanges };
  }
}
