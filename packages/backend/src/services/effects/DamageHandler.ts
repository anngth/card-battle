/**
 * Damage Effect Handler
 * Handles DAMAGE ability effects
 *
 * **Validates: Requirements 3.1, 3.3**
 */

import { AbilityContext, AbilityEffect, Target } from "@tk/shared";
import { BattleState } from "@tk/shared";
import {
  EffectHandler,
  EffectHandlerResult,
  findCard,
  findPlayer,
} from "./types";

export class DamageHandler implements EffectHandler {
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
        const oldHealth = card.health;
        const damage = context.ability.value;
        card.health = Math.max(0, card.health - damage);

        effects.push({
          targetId: target.id,
          targetType: "card",
          effect: AbilityEffect.DAMAGE,
          value: damage,
          actualValue: oldHealth - card.health,
        });

        stateChanges.push({
          type: "health",
          targetId: target.id,
          oldValue: oldHealth,
          newValue: card.health,
        });

        // Trigger death if health reaches 0
        if (card.health <= 0) {
          stateChanges.push({
            type: "death",
            targetId: target.id,
            oldValue: 1,
            newValue: 0,
          });
        }
      }
    } else if (target.type === "player") {
      const player = findPlayer(battle, target.id);
      if (player) {
        const oldHealth = player.health;
        const damage = context.ability.value;
        player.health = Math.max(0, player.health - damage);

        effects.push({
          targetId: target.id,
          targetType: "player",
          effect: AbilityEffect.DAMAGE,
          value: damage,
          actualValue: oldHealth - player.health,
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
