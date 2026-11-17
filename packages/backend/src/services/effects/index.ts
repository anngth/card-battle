/**
 * Effect Handlers Registry
 * Exports all effect handlers and creates the handler registry
 */

import { AbilityEffect } from "@tk/shared";
import { EffectHandler } from "./types";
import { DamageHandler } from "./DamageHandler";
import { HealHandler } from "./HealHandler";
import { BuffHandler } from "./BuffHandler";
import { DrawCardHandler } from "./DrawCardHandler";
import { SummonHandler } from "./SummonHandler";
import { DestroyHandler } from "./DestroyHandler";

// Export all handlers
export { DamageHandler } from "./DamageHandler";
export { HealHandler } from "./HealHandler";
export { BuffHandler } from "./BuffHandler";
export { DrawCardHandler } from "./DrawCardHandler";
export { SummonHandler } from "./SummonHandler";
export { DestroyHandler } from "./DestroyHandler";
export * from "./types";

/**
 * Create a registry mapping AbilityEffect to EffectHandler
 */
export function createEffectHandlerRegistry(): Map<
  AbilityEffect,
  EffectHandler
> {
  const registry = new Map<AbilityEffect, EffectHandler>();

  const damageHandler = new DamageHandler();
  const healHandler = new HealHandler();
  const buffHandler = new BuffHandler();
  const drawCardHandler = new DrawCardHandler();
  const summonHandler = new SummonHandler();
  const destroyHandler = new DestroyHandler();

  registry.set(AbilityEffect.DAMAGE, damageHandler);
  registry.set(AbilityEffect.HEAL, healHandler);
  registry.set(AbilityEffect.BUFF_ATTACK, buffHandler);
  registry.set(AbilityEffect.BUFF_DEFENSE, buffHandler);
  registry.set(AbilityEffect.DEBUFF_ATTACK, buffHandler);
  registry.set(AbilityEffect.DEBUFF_DEFENSE, buffHandler);
  registry.set(AbilityEffect.DRAW_CARD, drawCardHandler);
  registry.set(AbilityEffect.SUMMON, summonHandler);
  registry.set(AbilityEffect.DESTROY, destroyHandler);

  return registry;
}
