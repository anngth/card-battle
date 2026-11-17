/**
 * Property-Based Tests for Cooldown Manager
 *
 * **Feature: card-abilities-system, Property 14: Cooldown Tracking**
 * **Validates: Requirements 9.1, 9.2, 9.3, 9.4**
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { CooldownManager } from "../../services/CooldownManager";

// ============================================
// Property Tests
// ============================================

describe("Cooldown Manager - Property Tests", () => {
  /**
   * **Feature: card-abilities-system, Property 14: Cooldown Tracking**
   *
   * For any ability with cooldown C used at turn T, the ability SHALL NOT
   * be usable until turn T + C, and cooldown SHALL decrement by 1 each turn.
   *
   * **Validates: Requirements 9.1, 9.2, 9.3, 9.4**
   */
  describe("Cooldown Tracking", () => {
    it("should track cooldown and prevent ability use while on cooldown", () => {
      fc.assert(
        fc.property(
          fc.uuid(), // cardId
          fc.uuid(), // abilityId
          fc.integer({ min: 1, max: 10 }), // cooldown turns
          (cardId, abilityId, cooldownTurns) => {
            const cooldownManager = new CooldownManager();

            // Start cooldown
            cooldownManager.startCooldown(cardId, abilityId, cooldownTurns);

            // Should be on cooldown
            expect(cooldownManager.isOnCooldown(cardId, abilityId)).toBe(true);
            expect(
              cooldownManager.getRemainingCooldown(cardId, abilityId)
            ).toBe(cooldownTurns);
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should decrement cooldown by 1 each turn", () => {
      fc.assert(
        fc.property(
          fc.uuid(), // cardId
          fc.uuid(), // abilityId
          fc.integer({ min: 2, max: 10 }), // cooldown turns (min 2 to test decrement)
          (cardId, abilityId, cooldownTurns) => {
            const cooldownManager = new CooldownManager();

            cooldownManager.startCooldown(cardId, abilityId, cooldownTurns);

            // Process one turn end
            cooldownManager.processTurnEnd();

            // Cooldown should be decremented by 1
            expect(
              cooldownManager.getRemainingCooldown(cardId, abilityId)
            ).toBe(cooldownTurns - 1);
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should allow ability use after cooldown expires", () => {
      fc.assert(
        fc.property(
          fc.uuid(), // cardId
          fc.uuid(), // abilityId
          fc.integer({ min: 1, max: 5 }), // cooldown turns
          (cardId, abilityId, cooldownTurns) => {
            const cooldownManager = new CooldownManager();

            cooldownManager.startCooldown(cardId, abilityId, cooldownTurns);

            // Process turn ends until cooldown expires
            for (let i = 0; i < cooldownTurns; i++) {
              cooldownManager.processTurnEnd();
            }

            // Should no longer be on cooldown
            expect(cooldownManager.isOnCooldown(cardId, abilityId)).toBe(false);
            expect(
              cooldownManager.getRemainingCooldown(cardId, abilityId)
            ).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should track multiple abilities independently", () => {
      fc.assert(
        fc.property(
          fc.uuid(), // cardId
          fc.uuid(), // abilityId1
          fc.uuid(), // abilityId2
          fc.integer({ min: 1, max: 5 }), // cooldown1
          fc.integer({ min: 1, max: 5 }), // cooldown2
          (cardId, abilityId1, abilityId2, cooldown1, cooldown2) => {
            // Ensure different ability IDs
            if (abilityId1 === abilityId2) return;

            const cooldownManager = new CooldownManager();

            cooldownManager.startCooldown(cardId, abilityId1, cooldown1);
            cooldownManager.startCooldown(cardId, abilityId2, cooldown2);

            expect(
              cooldownManager.getRemainingCooldown(cardId, abilityId1)
            ).toBe(cooldown1);
            expect(
              cooldownManager.getRemainingCooldown(cardId, abilityId2)
            ).toBe(cooldown2);
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should remove card cooldowns when card is removed", () => {
      fc.assert(
        fc.property(
          fc.uuid(), // cardId
          fc.uuid(), // abilityId
          fc.integer({ min: 1, max: 10 }), // cooldown
          (cardId, abilityId, cooldown) => {
            const cooldownManager = new CooldownManager();

            cooldownManager.startCooldown(cardId, abilityId, cooldown);
            expect(cooldownManager.isOnCooldown(cardId, abilityId)).toBe(true);

            // Remove card cooldowns
            cooldownManager.removeCardCooldowns(cardId);

            // Should no longer be on cooldown
            expect(cooldownManager.isOnCooldown(cardId, abilityId)).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
