import { describe, it, expect } from "vitest";
import { calculateDamage, calculateExpGain, GAME_CONFIG } from "@tk/shared";

describe("Game Utility Functions", () => {
  describe("calculateDamage", () => {
    it("should return attack value when defense is 0", () => {
      expect(calculateDamage(10, 0)).toBe(10);
    });

    it("should reduce damage based on defense", () => {
      // At DEF=10, reduction is 50%
      expect(calculateDamage(10, 10)).toBe(5);
    });

    it("should return minimum 1 damage", () => {
      expect(calculateDamage(1, 10)).toBe(1);
    });

    it("should handle partial defense reduction", () => {
      // At DEF=5, reduction is 25%
      expect(calculateDamage(10, 5)).toBe(7);
    });
  });

  describe("calculateExpGain", () => {
    it("should give base exp to winner", () => {
      expect(calculateExpGain(1, 1, true)).toBe(50);
    });

    it("should give reduced exp to loser", () => {
      expect(calculateExpGain(1, 1, false)).toBe(15); // 50 * 0.3
    });

    it("should give bonus exp for defeating higher level opponent", () => {
      const exp = calculateExpGain(1, 5, true);
      expect(exp).toBeGreaterThan(50);
    });
  });

  describe("GAME_CONFIG", () => {
    it("should have valid health value", () => {
      expect(GAME_CONFIG.MAX_HEALTH).toBe(30);
    });

    it("should have valid energy cap", () => {
      expect(GAME_CONFIG.MAX_ENERGY).toBe(10);
    });

    it("should have valid hand size", () => {
      expect(GAME_CONFIG.MAX_HAND_SIZE).toBe(7);
    });

    it("should have valid board size", () => {
      expect(GAME_CONFIG.MAX_BOARD_SIZE).toBe(7);
    });
  });
});
