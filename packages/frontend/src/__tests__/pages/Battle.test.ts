import { describe, it, expect } from "vitest";
import {
  BattleAction,
  BattleState,
  BattleStatus,
  BattleType,
} from "@tk/shared";

// Helper functions extracted from Battle.tsx for testing
function getMyState(
  battleState: BattleState | null,
  userId: string | undefined
) {
  if (!battleState || !userId) return undefined;
  return battleState.player1.userId === userId
    ? battleState.player1
    : battleState.player2;
}

function getOpponentState(
  battleState: BattleState | null,
  userId: string | undefined
) {
  if (!battleState || !userId) return undefined;
  return battleState.player1.userId === userId
    ? battleState.player2
    : battleState.player1;
}

function checkIsMyTurn(
  battleState: BattleState | null,
  userId: string | undefined
): boolean {
  if (!battleState || !userId) return false;
  const isPlayer1 = battleState.player1.userId === userId;
  return (
    (battleState.currentTurn === 1 && isPlayer1) ||
    (battleState.currentTurn === 2 && !isPlayer1)
  );
}

// Mock battle state for testing
const createMockBattleState = (currentTurn: 1 | 2 = 1): BattleState => ({
  id: "battle-1",
  type: BattleType.RANKED,
  status: BattleStatus.IN_PROGRESS,
  player1: {
    userId: "user-1",
    username: "Player1",
    deckId: "deck-1",
    health: 30,
    energy: 5,
    hand: [],
    board: [],
    graveyard: [],
  },
  player2: {
    userId: "user-2",
    username: "Player2",
    deckId: "deck-2",
    health: 30,
    energy: 4,
    hand: [],
    board: [],
    graveyard: [],
  },
  currentTurn,
  turnNumber: 1,
  turnTimer: 120,
  createdAt: new Date(),
});

describe("Battle Page Logic", () => {
  describe("Player State Access", () => {
    it("should correctly identify my state when I am player1", () => {
      const battleState = createMockBattleState();
      const myState = getMyState(battleState, "user-1");

      expect(myState).toBeDefined();
      expect(myState?.userId).toBe("user-1");
      expect(myState?.username).toBe("Player1");
    });

    it("should correctly identify my state when I am player2", () => {
      const battleState = createMockBattleState();
      const myState = getMyState(battleState, "user-2");

      expect(myState).toBeDefined();
      expect(myState?.userId).toBe("user-2");
      expect(myState?.username).toBe("Player2");
    });

    it("should correctly identify opponent state when I am player1", () => {
      const battleState = createMockBattleState();
      const opponentState = getOpponentState(battleState, "user-1");

      expect(opponentState).toBeDefined();
      expect(opponentState?.userId).toBe("user-2");
      expect(opponentState?.username).toBe("Player2");
    });

    it("should correctly identify opponent state when I am player2", () => {
      const battleState = createMockBattleState();
      const opponentState = getOpponentState(battleState, "user-2");

      expect(opponentState).toBeDefined();
      expect(opponentState?.userId).toBe("user-1");
      expect(opponentState?.username).toBe("Player1");
    });

    it("should return undefined when battleState is null", () => {
      expect(getMyState(null, "user-1")).toBeUndefined();
      expect(getOpponentState(null, "user-1")).toBeUndefined();
    });

    it("should return undefined when userId is undefined", () => {
      const battleState = createMockBattleState();
      expect(getMyState(battleState, undefined)).toBeUndefined();
      expect(getOpponentState(battleState, undefined)).toBeUndefined();
    });
  });

  describe("Turn Checking Logic", () => {
    it("should return true when it is player1 turn and I am player1", () => {
      const battleState = createMockBattleState(1);
      expect(checkIsMyTurn(battleState, "user-1")).toBe(true);
    });

    it("should return false when it is player1 turn and I am player2", () => {
      const battleState = createMockBattleState(1);
      expect(checkIsMyTurn(battleState, "user-2")).toBe(false);
    });

    it("should return true when it is player2 turn and I am player2", () => {
      const battleState = createMockBattleState(2);
      expect(checkIsMyTurn(battleState, "user-2")).toBe(true);
    });

    it("should return false when it is player2 turn and I am player1", () => {
      const battleState = createMockBattleState(2);
      expect(checkIsMyTurn(battleState, "user-1")).toBe(false);
    });

    it("should return false when battleState is null", () => {
      expect(checkIsMyTurn(null, "user-1")).toBe(false);
    });

    it("should return false when userId is undefined", () => {
      const battleState = createMockBattleState();
      expect(checkIsMyTurn(battleState, undefined)).toBe(false);
    });
  });

  describe("Battle Action Payloads", () => {
    it("should use BattleAction enum for PLAY_CARD action", () => {
      const action = {
        action: BattleAction.PLAY_CARD,
        cardId: "card-1",
        position: 0,
      };

      expect(action.action).toBe(BattleAction.PLAY_CARD);
      expect(action.action).toBe("play_card");
    });

    it("should use BattleAction enum for ATTACK action", () => {
      const action = {
        action: BattleAction.ATTACK,
        attackerId: "card-1",
        targetId: "card-2",
      };

      expect(action.action).toBe(BattleAction.ATTACK);
      expect(action.action).toBe("attack");
    });

    it("should use BattleAction enum for END_TURN action", () => {
      const action = {
        action: BattleAction.END_TURN,
      };

      expect(action.action).toBe(BattleAction.END_TURN);
      expect(action.action).toBe("end_turn");
    });

    it("should use BattleAction enum for SURRENDER action", () => {
      const action = {
        action: BattleAction.SURRENDER,
      };

      expect(action.action).toBe(BattleAction.SURRENDER);
      expect(action.action).toBe("surrender");
    });
  });
});
