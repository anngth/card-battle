/**
 * Buff/Debuff Effect Handler
 * Handles BUFF_ATTACK, BUFF_DEFENSE, DEBUFF_ATTACK, DEBUFF_DEFENSE effects
 *
 * **Validates: Requirements 4.1, 4.2**
 */

import {
  AbilityContext,
  AbilityEffect,
  Target,
  ActiveEffect,
  StackBehavior,
} from "@tk/shared";
import { BattleState } from "@tk/shared";
import { EffectHandler, EffectHandlerResult, findCard } from "./types";
import { v4 as uuidv4 } from "uuid";

export class BuffHandler implements EffectHandler {
  apply(
    battle: BattleState,
    context: AbilityContext,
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

    const effect = context.ability.effect;
    const value = context.ability.value;
    const duration = context.ability.duration ?? 1;
    const stackBehavior =
      context.ability.stackBehavior ?? StackBehavior.REFRESH;

    // Create active effect
    const activeEffect: ActiveEffect = {
      id: uuidv4(),
      sourceCardId: context.sourceCardId,
      sourceAbilityId: context.ability.id,
      effect: effect,
      value: value,
      remainingDuration: duration,
      appliedAt: (battle as any).turnNumber ?? 1,
      stackBehavior: stackBehavior,
    };

    // Initialize activeEffects array if needed
    if (!(card as any).activeEffects) {
      (card as any).activeEffects = [];
    }

    // Apply stat change based on effect type
    let statType: "attack" | "defense";
    let oldValue: number;
    let newValue: number;

    switch (effect) {
      case AbilityEffect.BUFF_ATTACK:
        statType = "attack";
        oldValue = card.attack;
        card.attack += value;
        newValue = card.attack;
        break;
      case AbilityEffect.BUFF_DEFENSE:
        statType = "defense";
        oldValue = card.defense;
        card.defense += value;
        newValue = card.defense;
        break;
      case AbilityEffect.DEBUFF_ATTACK:
        statType = "attack";
        oldValue = card.attack;
        card.attack = Math.max(0, card.attack - value);
        newValue = card.attack;
        break;
      case AbilityEffect.DEBUFF_DEFENSE:
        statType = "defense";
        oldValue = card.defense;
        card.defense = Math.max(0, card.defense - value);
        newValue = card.defense;
        break;
      default:
        return { effects, stateChanges };
    }

    // Add active effect to card
    (card as any).activeEffects.push(activeEffect);

    effects.push({
      targetId: target.id,
      targetType: "card",
      effect: effect,
      value: value,
      actualValue: Math.abs(newValue - oldValue),
    });

    stateChanges.push({
      type: statType,
      targetId: target.id,
      oldValue: oldValue,
      newValue: newValue,
    });

    return { effects, stateChanges };
  }
}
