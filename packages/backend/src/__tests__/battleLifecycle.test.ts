import { describe, it, expect, vi } from "vitest";

vi.mock("../db/init", () => ({ db: {}, sql: {} }));

import { BattleManager } from "../services/BattleManager";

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

function battle(id: string) {
  return {
    id,
    status: "in_progress",
    player1: { userId: "a" },
    player2: { userId: "b" },
  };
}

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

  it("disconnect abandons the battle, notifies the opponent and frees memory", () => {
    const bm = makeManager();
    const a = conn("a", "b1");
    const b = conn("b", "b1");
    bm.connections.set("a", a);
    bm.connections.set("b", b);
    bm.battles.set("b1", battle("b1"));

    bm.handleDisconnect(a);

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
