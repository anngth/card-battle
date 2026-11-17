/**
 * Property-Based Tests for Ability Validation
 *
 * **Feature: card-abilities-system, Property 1: Ability Definition Validation**
 * **Validates: Requirements 1.4**
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  AbilityTrigger,
  AbilityTarget,
  AbilityEffect,
  StackBehavior,
  validateAbilityDefinition,
  type AbilityDefinition,
} from "@tk/shared";

// ============================================
// Generators for valid ability definitions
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

const validName = fc
  .string({ minLength: 1, maxLength: 50 })
  .filter((s) => s.trim().length > 0);
const validDescription = fc
  .string({ minLength: 1, maxLength: 200 })
  .filter((s) => s.trim().length > 0);
const validValue = fc.integer({ min: 0, max: 100 });
const validDuration = fc.integer({ min: 1, max: 10 });
const validEnergyCost = fc.integer({ min: 0, max: 10 });
const validCooldown = fc.integer({ min: 0, max: 10 });
const validPriority = fc.integer();

// Generator for valid ability definition
const validAbilityDefinitionArb = fc.record({
  id: validUuid,
  name: validName,
  description: validDescription,
  trigger: validAbilityTrigger,
  target: validAbilityTarget,
  effect: validAbilityEffect,
  value: validValue,
  duration: fc.option(validDuration, { nil: undefined }),
  energyCost: fc.option(validEnergyCost, { nil: undefined }),
  cooldown: fc.option(validCooldown, { nil: undefined }),
  stackBehavior: fc.option(validStackBehavior, { nil: undefined }),
  priority: fc.option(validPriority, { nil: undefined }),
  summonCardId: fc.option(validUuid, { nil: undefined }),
});

// ============================================
// Property Tests
// ============================================

describe("Ability Definition Validation - Property Tests", () => {
  /**
   * **Feature: card-abilities-system, Property 1: Ability Definition Validation**
   *
   * For any ability definition object, the validator SHALL accept it if and only if
   * all required fields (id, name, description, trigger, target, effect, value) are
   * present and valid according to their type constraints.
   *
   * **Validates: Requirements 1.4**
   */
  it("should accept valid ability definitions with all required fields", () => {
    fc.assert(
      fc.property(validAbilityDefinitionArb, (ability) => {
        const result = validateAbilityDefinition(ability);
        expect(result).not.toBeNull();
        expect(result?.id).toBe(ability.id);
        expect(result?.name).toBe(ability.name);
        expect(result?.trigger).toBe(ability.trigger);
        expect(result?.target).toBe(ability.target);
        expect(result?.effect).toBe(ability.effect);
        expect(result?.value).toBe(ability.value);
      }),
      { numRuns: 100 }
    );
  });

  it("should reject ability definitions with missing id", () => {
    fc.assert(
      fc.property(validAbilityDefinitionArb, (ability) => {
        const invalidAbility = { ...ability, id: undefined };
        const result = validateAbilityDefinition(invalidAbility);
        expect(result).toBeNull();
      }),
      { numRuns: 100 }
    );
  });

  it("should reject ability definitions with invalid id format", () => {
    fc.assert(
      fc.property(
        validAbilityDefinitionArb,
        fc.string().filter((s) => !isValidUuid(s)),
        (ability, invalidId) => {
          const invalidAbility = { ...ability, id: invalidId };
          const result = validateAbilityDefinition(invalidAbility);
          expect(result).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it("should reject ability definitions with empty name", () => {
    fc.assert(
      fc.property(validAbilityDefinitionArb, (ability) => {
        const invalidAbility = { ...ability, name: "" };
        const result = validateAbilityDefinition(invalidAbility);
        expect(result).toBeNull();
      }),
      { numRuns: 100 }
    );
  });

  it("should reject ability definitions with name exceeding max length", () => {
    fc.assert(
      fc.property(
        validAbilityDefinitionArb,
        fc.string({ minLength: 51, maxLength: 100 }),
        (ability, longName) => {
          const invalidAbility = { ...ability, name: longName };
          const result = validateAbilityDefinition(invalidAbility);
          expect(result).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it("should reject ability definitions with invalid trigger type", () => {
    fc.assert(
      fc.property(
        validAbilityDefinitionArb,
        fc
          .string()
          .filter(
            (s) => !Object.values(AbilityTrigger).includes(s as AbilityTrigger)
          ),
        (ability, invalidTrigger) => {
          const invalidAbility = { ...ability, trigger: invalidTrigger };
          const result = validateAbilityDefinition(invalidAbility);
          expect(result).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it("should reject ability definitions with invalid target type", () => {
    fc.assert(
      fc.property(
        validAbilityDefinitionArb,
        fc
          .string()
          .filter(
            (s) => !Object.values(AbilityTarget).includes(s as AbilityTarget)
          ),
        (ability, invalidTarget) => {
          const invalidAbility = { ...ability, target: invalidTarget };
          const result = validateAbilityDefinition(invalidAbility);
          expect(result).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it("should reject ability definitions with invalid effect type", () => {
    fc.assert(
      fc.property(
        validAbilityDefinitionArb,
        fc
          .string()
          .filter(
            (s) => !Object.values(AbilityEffect).includes(s as AbilityEffect)
          ),
        (ability, invalidEffect) => {
          const invalidAbility = { ...ability, effect: invalidEffect };
          const result = validateAbilityDefinition(invalidAbility);
          expect(result).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it("should reject ability definitions with value out of range", () => {
    fc.assert(
      fc.property(
        validAbilityDefinitionArb,
        fc.oneof(fc.integer({ max: -1 }), fc.integer({ min: 101 })),
        (ability, invalidValue) => {
          const invalidAbility = { ...ability, value: invalidValue };
          const result = validateAbilityDefinition(invalidAbility);
          expect(result).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it("should reject ability definitions with non-integer value", () => {
    fc.assert(
      fc.property(
        validAbilityDefinitionArb,
        fc.double({ min: 0.1, max: 99.9 }).filter((n) => !Number.isInteger(n)),
        (ability, floatValue) => {
          const invalidAbility = { ...ability, value: floatValue };
          const result = validateAbilityDefinition(invalidAbility);
          expect(result).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  it("should accept ability definitions with valid optional fields", () => {
    fc.assert(
      fc.property(
        validAbilityDefinitionArb,
        validDuration,
        validEnergyCost,
        validCooldown,
        validStackBehavior,
        (ability, duration, energyCost, cooldown, stackBehavior) => {
          const abilityWithOptionals = {
            ...ability,
            duration,
            energyCost,
            cooldown,
            stackBehavior,
          };
          const result = validateAbilityDefinition(abilityWithOptionals);
          expect(result).not.toBeNull();
          expect(result?.duration).toBe(duration);
          expect(result?.energyCost).toBe(energyCost);
          expect(result?.cooldown).toBe(cooldown);
          expect(result?.stackBehavior).toBe(stackBehavior);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Helper function to check UUID format
function isValidUuid(str: string): boolean {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
}
