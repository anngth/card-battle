/**
 * Property-Based Tests for Ability Serialization
 *
 * **Feature: card-abilities-system, Property 12: Ability State Serialization Round-Trip**
 * **Feature: card-abilities-system, Property 13: Ability Definition Serialization Round-Trip**
 * **Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5**
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  AbilityTrigger,
  AbilityTarget,
  AbilityEffect,
  StackBehavior,
  type ActiveEffect,
  type AbilityDefinition,
  serializeAbilityState,
  deserializeAbilityState,
  serializeAbilityDefinition,
  deserializeAbilityDefinition,
} from "@tk/shared";

// ============================================
// Generators
// ============================================

const validUuid = fc.uuid();

const validAbilityTrigger = fc.constantFrom(
  AbilityTrigger.ON_PLAY,
  AbilityTrigger.ON_ATTACK,
  AbilityTrigger.ON_DEATH,
  AbilityTrigger.ON_TURN_START,
  AbilityTrigger.ON_TURN_END,
  AbilityTrigger.PASSIVE
);

const validAbilityTarget = fc.constantFrom(
  AbilityTarget.SELF,
  AbilityTarget.SINGLE_ALLY,
  AbilityTarget.SINGLE_ENEMY,
  AbilityTarget.ALL_ALLIES,
  AbilityTarget.ALL_ENEMIES,
  AbilityTarget.ALL_UNITS,
  AbilityTarget.PLAYER,
  AbilityTarget.ENEMY_PLAYER
);

const validAbilityEffect = fc.constantFrom(
  AbilityEffect.DAMAGE,
  AbilityEffect.HEAL,
  AbilityEffect.BUFF_ATTACK,
  AbilityEffect.BUFF_DEFENSE,
  AbilityEffect.DEBUFF_ATTACK,
  AbilityEffect.DEBUFF_DEFENSE,
  AbilityEffect.DRAW_CARD,
  AbilityEffect.DESTROY,
  AbilityEffect.SUMMON
);

const validStackBehavior = fc.constantFrom(
  StackBehavior.REFRESH,
  StackBehavior.STACK,
  StackBehavior.REPLACE,
  StackBehavior.IGNORE
);

// Generator for valid active effect
const validActiveEffectArb: fc.Arbitrary<ActiveEffect> = fc.record({
  id: validUuid,
  sourceCardId: validUuid,
  sourceAbilityId: validUuid,
  effect: validAbilityEffect,
  value: fc.integer({ min: 1, max: 100 }),
  remainingDuration: fc.integer({ min: 0, max: 10 }),
  appliedAt: fc.integer({ min: 1, max: 100 }),
  stackBehavior: validStackBehavior,
});

// Generator for valid ability definition
const validAbilityDefinitionArb: fc.Arbitrary<AbilityDefinition> = fc.record({
  id: validUuid,
  name: fc
    .string({ minLength: 1, maxLength: 50 })
    .filter((s) => s.trim().length > 0),
  description: fc
    .string({ minLength: 1, maxLength: 200 })
    .filter((s) => s.trim().length > 0),
  trigger: validAbilityTrigger,
  target: validAbilityTarget,
  effect: validAbilityEffect,
  value: fc.integer({ min: 0, max: 100 }),
  duration: fc.option(fc.integer({ min: 1, max: 10 }), { nil: undefined }),
  energyCost: fc.option(fc.integer({ min: 0, max: 10 }), { nil: undefined }),
  cooldown: fc.option(fc.integer({ min: 0, max: 10 }), { nil: undefined }),
  stackBehavior: fc.option(validStackBehavior, { nil: undefined }),
  priority: fc.option(fc.integer(), { nil: undefined }),
  summonCardId: fc.option(validUuid, { nil: undefined }),
});

// Generator for ability state map
const validAbilityStateArb = fc
  .array(
    fc.tuple(
      validUuid,
      fc.array(validActiveEffectArb, { minLength: 1, maxLength: 5 })
    ),
    { minLength: 0, maxLength: 10 }
  )
  .map((entries) => new Map(entries));

// ============================================
// Property Tests
// ============================================

describe("Ability Serialization - Property Tests", () => {
  /**
   * **Feature: card-abilities-system, Property 12: Ability State Serialization Round-Trip**
   *
   * For any valid ability state (map of card IDs to active effects),
   * serializing then deserializing SHALL produce an equivalent state.
   *
   * **Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5**
   */
  it("should round-trip ability state through serialization", () => {
    fc.assert(
      fc.property(validAbilityStateArb, (state) => {
        const serialized = serializeAbilityState(state);
        const deserialized = deserializeAbilityState(serialized);

        expect(deserialized).not.toBeNull();
        expect(deserialized!.size).toBe(state.size);

        for (const [cardId, effects] of state.entries()) {
          const deserializedEffects = deserialized!.get(cardId);
          expect(deserializedEffects).toBeDefined();
          expect(deserializedEffects!.length).toBe(effects.length);

          for (let i = 0; i < effects.length; i++) {
            expect(deserializedEffects![i]).toEqual(effects[i]);
          }
        }
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: card-abilities-system, Property 13: Ability Definition Serialization Round-Trip**
   *
   * For any valid ability definition, serializing then deserializing
   * SHALL produce an equivalent ability definition.
   *
   * **Validates: Requirements 8.3, 8.4, 8.5**
   */
  it("should round-trip ability definition through serialization", () => {
    fc.assert(
      fc.property(validAbilityDefinitionArb, (ability) => {
        const serialized = serializeAbilityDefinition(ability);
        const deserialized = deserializeAbilityDefinition(serialized);

        expect(deserialized).not.toBeNull();
        expect(deserialized!.id).toBe(ability.id);
        expect(deserialized!.name).toBe(ability.name);
        expect(deserialized!.description).toBe(ability.description);
        expect(deserialized!.trigger).toBe(ability.trigger);
        expect(deserialized!.target).toBe(ability.target);
        expect(deserialized!.effect).toBe(ability.effect);
        expect(deserialized!.value).toBe(ability.value);
        expect(deserialized!.duration).toBe(ability.duration);
        expect(deserialized!.energyCost).toBe(ability.energyCost);
        expect(deserialized!.cooldown).toBe(ability.cooldown);
        expect(deserialized!.stackBehavior).toBe(ability.stackBehavior);
        expect(deserialized!.priority).toBe(ability.priority);
        expect(deserialized!.summonCardId).toBe(ability.summonCardId);
      }),
      { numRuns: 100 }
    );
  });

  it("should return null for invalid JSON in ability state", () => {
    const invalidJson = "not valid json";
    const result = deserializeAbilityState(invalidJson);
    expect(result).toBeNull();
  });

  it("should return null for invalid JSON in ability definition", () => {
    const invalidJson = "not valid json";
    const result = deserializeAbilityDefinition(invalidJson);
    expect(result).toBeNull();
  });

  it("should return null for wrong version in ability state", () => {
    const wrongVersion = JSON.stringify({ activeEffects: {}, version: 999 });
    const result = deserializeAbilityState(wrongVersion);
    expect(result).toBeNull();
  });
});
