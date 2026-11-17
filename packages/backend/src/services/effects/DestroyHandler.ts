/**
 * Destroy Effect Handler
 * Handles DESTROY ability effects (instant kill)
 *
 * **Validates: Requirements 3.3**
 */

import { AbilityContext, AbilityEffect, Target } from "@tk/shared";
import { BattleState } from "@tk/shared";
import { EffectHandler, EffectHandlerResult, findCard } from "./types";

export class DestroyHandler implements EffectHandler {
  apply(
    battle: BattleState,
    _context: AbilityContext,
    target: Target
  ): EffectHandlerResult {
    const effects: EffectHandlerResult["effects"] = [];
    const stateChanges: EffectHandlerResult["stateChanges"] = [];

    if (target.type !== "card") {
      return { effects, stateChanges };
    }

    const card = findCard(battle, target.id);
    if (!card || card.health <= 0) {
      return { effects, stateChanges };
    }

    const oldHealth = card.health;
    card.health = 0;

    effects.push({
      targetId: target.id,
      targetType: "card",
      effect: AbilityEffect.DESTROY,
      value: 1,
      actualValue: 1,
    });

    stateChanges.push({
      type: "health",
      targetId: target.id,
      oldValue: oldHealth,
      newValue: 0,
    });

    stateChanges.push({
      type: "death",
      targetId: target.id,
      oldValue: 1,
      newValue: 0,
    });

    return { effects, stateChanges };
  }
}
