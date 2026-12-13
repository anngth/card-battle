import { describe, it, expect, vi } from "vitest";
import {
  AbilityEffect, AbilityTarget, AbilityTrigger, BattleAction, BattleStatus, BattleType,
  CardRarity, CardType, Faction, type BattleState, type Card,
} from "@tk/shared";

vi.mock("../db/init", () => ({ db: { transaction: vi.fn().mockResolvedValue(undefined) }, sql: {} }));

import { BattleManager } from "../services/BattleManager";
import { toBattleView } from "../services/battleView";

function makeManager() {
  const fastify = {
    get: vi.fn(),
    log: { info: vi.fn(), error: vi.fn() },
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return new BattleManager(fastify as any) as any;
}

function conn(userId: string, battleId?: string) {
  return {
    userId,
    username: userId,
    battleId,
    socket: { readyState: 1, send: vi.fn(), close: vi.fn() },
  };
}

function battle(id: string): BattleState {
  const player = (userId: string) => ({
    userId,
    username: userId,
    deckId: `deck-${userId}`,
    health: 30,
    energy: 1,
    hand: [],
    board: [],
    graveyard: [],
  });

  return {
    id,
    type: BattleType.RANKED,
    status: BattleStatus.IN_PROGRESS,
    player1: player("a"),
    player2: player("b"),
    currentTurn: 1,
    turnNumber: 1,
    turnTimer: 120,
    createdAt: new Date(),
  };
}

function card(id: string, props: Partial<Card> = {}): Card {
  return { id, name: id, type: CardType.SOLDIER, faction: Faction.WU, rarity: CardRarity.COMMON,
    energyCost: 1, attack: 2, defense: 0, health: 3, morale: 1, abilities: [], era: "Early", ...props };
}

function targetedCard(id: string, type: CardType, effect: AbilityEffect, energyCost: number, extraCost = 0): Card {
  const ability = { id, name: id, description: id, effect, trigger: AbilityTrigger.ON_PLAY,
    target: AbilityTarget.SINGLE_ENEMY, value: 5, energyCost: extraCost };
  return card(id, { type, energyCost, abilities: [ability] });
}

describe("Ranked targeted card plays", () => {
  it("casts Ambush on the selected enemy even when all seven friendly slots are occupied", async () => {
    const bm = makeManager();
    const game = battle("ambush");
    const connection = conn("a", game.id);
    bm.connections.set("a", connection);
    bm.battles.set(game.id, game);
    game.player1.energy = 3;
    game.player1.board = Array.from({ length: 7 }, (_, index) => card(`ally-${index}`));
    game.player1.hand = [targetedCard("ambush", CardType.STRATAGEM, AbilityEffect.DAMAGE, 3)];
    game.player2.board = [card("weak"), card("chosen", { health: 5 })];

    const action = { action: BattleAction.PLAY_CARD, cardId: "ambush", position: 7 };
    await bm.handleMessage(connection, { type: "action", payload: action });
    expect(game.player1.hand).toHaveLength(1);
    expect(game.player1.energy).toBe(3);

    await bm.handleMessage(connection, { type: "action", payload: { ...action, targetId: "chosen" } });
    expect(game.player1.board).toHaveLength(7);
    expect(game.player1.energy).toBe(0);
    expect(game.player1.graveyard.map(({ id }) => id)).toEqual(["ambush"]);
    expect(game.player2.board.map(({ id }) => id)).toEqual(["weak"]);
  });

  it("charges for Execute only after the player selects an affordable, eligible target", () => {
    const bm = makeManager();
    const game = battle("execute");
    game.player1.energy = 7;
    game.player1.hand = [targetedCard("assassin", CardType.SOLDIER, AbilityEffect.DESTROY, 6, 2)];
    game.player2.board = [card("weak", { health: 1 }), card("chosen"), card("too-strong", { health: 4 })];
    const action = { action: BattleAction.PLAY_CARD, cardId: "assassin" };

    expect(toBattleView(game, "a").playOptions).toEqual([{ cardId: "assassin", cost: 6 }]);
    expect(toBattleView(game, "b").playOptions).toBeUndefined();
    expect(bm.processAction(game, "a", { ...action, targetId: "chosen" }).success).toBe(false);
    expect(game.player1.energy).toBe(7);

    game.player1.energy = 8;
    expect(toBattleView(game, "a").playOptions).toEqual([
      { cardId: "assassin", cost: 6 },
      { cardId: "assassin", targetId: "weak", cost: 8 },
      { cardId: "assassin", targetId: "chosen", cost: 8 },
    ]);
    expect(bm.processAction(game, "a", { ...action, targetId: "too-strong" }).success).toBe(false);
    expect(game.player1.energy).toBe(8);

    const withoutExecute = structuredClone(game);
    expect(bm.processAction(withoutExecute, "a", action).success).toBe(true);
    expect(withoutExecute.player1.energy).toBe(2);
    expect(withoutExecute.player2.board).toHaveLength(3);

    expect(bm.processAction(game, "a", { ...action, targetId: "chosen" }).success).toBe(true);
    expect(game.player1.energy).toBe(0);
    expect(game.player2.board.map(({ id }) => id)).toEqual(["weak", "too-strong"]);
  });
});

describe("BattleManager lifecycle", () => {
  it("finalizeBattle releases battle, executor and battleId", () => {
    const bm = makeManager();
    const a = conn("a", "b1");
    const b = conn("b", "b1");
    bm.connections.set("a", a);
    bm.connections.set("b", b);
    bm.battles.set("b1", battle("b1"));
    bm.getAbilityExecutor("b1");

    bm.finalizeBattle("b1");

    expect(bm.battles.size).toBe(0);
    expect(bm.abilityExecutors.size).toBe(0);
    expect(a.battleId).toBeUndefined();
    expect(b.battleId).toBeUndefined();
  });

  it("disconnect abandons the battle, notifies the opponent and frees memory", async () => {
    const bm = makeManager();
    const a = conn("a", "b1");
    const b = conn("b", "b1");
    bm.connections.set("a", a);
    bm.connections.set("b", b);
    bm.battles.set("b1", battle("b1"));

    await bm.handleDisconnect(a);

    expect(bm.battles.size).toBe(0);
    expect(bm.connections.has("a")).toBe(false);
    const sent = JSON.parse(b.socket.send.mock.calls[0][0]);
    expect(sent.type).toBe("battle_end");
    expect(sent.winnerId).toBe("b");
  });

  it("close of a replaced socket does not drop the new connection", () => {
    const bm = makeManager();
    const oldConn = conn("a", "b1");
    const newConn = conn("a", "b1");
    bm.connections.set("a", newConn);
    bm.connections.set("b", conn("b", "b1"));
    bm.battles.set("b1", battle("b1"));

    bm.handleDisconnect(oldConn);

    expect(bm.connections.get("a")).toBe(newConn);
    expect(bm.battles.size).toBe(1);
  });
});
