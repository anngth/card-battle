import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { AbilityEffect, AbilityTarget, AbilityTrigger, CardType, Faction, type AbilityDefinition } from "@tk/shared";
import {
  applyPracticeMove, makePracticeGame, practiceChoices, practiceView, runPracticeBot,
  type PracticeDefinition, type PracticeGame,
} from "../services/practice/rules";
import { oldestFinishedSession, type PracticeSession } from "../services/practice/sessions";

function card(name: string, options: Partial<PracticeDefinition> = {}): PracticeDefinition {
  return {
    id: randomUUID(), name, type: CardType.SOLDIER, faction: Faction.NEUTRAL, energyCost: 1,
    attack: 2, defense: 0, health: 1, guard: false, abilities: [], ...options,
  };
}

function effect(options: Partial<AbilityDefinition> = {}): AbilityDefinition {
  return {
    id: randomUUID(), name: "Effect", description: "Test effect", trigger: AbilityTrigger.ON_PLAY,
    effect: AbilityEffect.DAMAGE, target: AbilityTarget.SINGLE_ENEMY, value: 5, ...options,
  };
}

function setup(player = card("Frontier Scout"), bot = card("Militia", { attack: 1, defense: 1, health: 2 })) {
  return makePracticeGame(randomUUID(), randomUUID(),
    { name: "Test deck", faction: Faction.WEI, cards: Array(20).fill(player) },
    { name: "Opponent", faction: Faction.SHU, cards: Array(20).fill(bot) },
    (max) => max === 2 ? 0 : max - 1);
}

function play(game: PracticeGame, owner: "player" | "bot", targetId?: string) {
  const cardId = game.seats[owner].hand[0].id;
  expect(applyPracticeMove(game, owner, { kind: "play", cardId, targetId })).toBe(true);
  return cardId;
}

function pass(game: PracticeGame, owner: "player" | "bot") {
  expect(applyPracticeMove(game, owner, { kind: "pass" })).toBe(true);
}

describe("practice battle rules", () => {
  it("makes room using the oldest result and never evicts an active match", () => {
    const active = setup();
    const newer = setup();
    const older = setup();
    applyPracticeMove(newer, "player", { kind: "surrender" });
    applyPracticeMove(older, "player", { kind: "surrender" });
    const sessions = new Map<string, PracticeSession>([
      ["active", { game: active, touched: 100 }],
      ["newer-result", { game: newer, touched: 300 }],
    ]);
    sessions.set("older-result", { game: older, touched: 200 });
    expect(oldestFinishedSession(sessions)).toBe("older-result");
    sessions.delete("older-result");
    sessions.delete("newer-result");
    expect(oldestFinishedSession(sessions)).toBeUndefined();
  });

  it("plays the reference match through round nine and conserves cards", () => {
    const game = setup();
    const { player, bot } = game.seats;
    expect([player.hand.length, player.energy, bot.hand.length]).toEqual([5, 1, 5]);
    const first = play(game, "player");
    const strike = { kind: "attack", cardId: first, targetId: "commander" } as const;
    expect(applyPracticeMove(game, "player", strike)).toBe(false);
    pass(game, "player");
    expect([bot.hand.length, bot.energy]).toEqual([6, 1]);
    pass(game, "bot");
    expect(player.energy).toBe(2);
    expect(applyPracticeMove(game, "player", strike)).toBe(true);
    expect(bot.health).toBe(28);
    expect(applyPracticeMove(game, "player", strike)).toBe(false);
    const second = play(game, "player");
    for (let round = 3; round <= 9; round++) {
      pass(game, "player");
      pass(game, "bot");
      expect(game.round).toBe(round);
      expect(applyPracticeMove(game, "player", strike)).toBe(true);
      expect(applyPracticeMove(game, "player", { ...strike, cardId: second })).toBe(true);
    }
    expect(game.result).toEqual({ winner: "player", reason: "combat" });
    expect([player.deck.length, bot.deck.length]).toEqual([7, 7]);
    expect([player.hand.length, player.discard.length, bot.hand.length, bot.discard.length]).toEqual([7, 4, 7, 6]);
    expect(applyPracticeMove(game, "player", { kind: "pass" })).toBe(false);
  });

  it("does not spend an attack for a fake target, honors Guard, and resolves retaliation together", () => {
    const game = setup(undefined, card("Guardian", { attack: 1, defense: 1, health: 2, guard: true }));
    const scout = play(game, "player");
    pass(game, "player");
    const guard = play(game, "bot");
    pass(game, "bot");
    const before = structuredClone(game);
    for (const targetId of ["commander", randomUUID(), scout]) {
      expect(applyPracticeMove(game, "player", { kind: "attack", cardId: scout, targetId })).toBe(false);
    }
    expect(game).toEqual(before);
    expect(applyPracticeMove(game, "player", { kind: "attack", cardId: scout, targetId: guard })).toBe(true);
    expect(game.seats.player.board).toHaveLength(0);
    expect(game.seats.bot.board[0].health).toBe(1);
  });

  it("resolves a targeted stratagem even while the friendly board is full", () => {
    const game = setup(card("Ambush", { type: CardType.STRATAGEM, energyCost: 3, health: 0, abilities: [effect()] }));
    const { player, bot } = game.seats;
    player.energy = 3;
    player.board = Array.from({ length: 6 }, (_, index) => ({
      id: randomUUID(), definition: card("Ally"), health: 1, ready: false, entered: index, buffs: [],
    }));
    const target = { id: randomUUID(), definition: card("Enemy", { health: 5 }), health: 5, ready: false, entered: 6, buffs: [] };
    bot.board.push(target);
    const cardId = player.hand[0].id;
    expect(applyPracticeMove(game, "player", { kind: "play", cardId })).toBe(false);
    play(game, "player", target.id);
    expect(player.board).toHaveLength(6);
    expect(player.energy).toBe(0);
    expect(player.discard[0].id).toBe(cardId);
    expect(bot.board).toHaveLength(0);
  });

  it("makes the assassin optional and only charges for a legal target of at most three HP", () => {
    const game = setup(card("Wu Assassin", { energyCost: 6, abilities: [effect({ effect: AbilityEffect.DESTROY, energyCost: 2 })] }));
    const { player, bot } = game.seats;
    const target = { id: randomUUID(), definition: card("Enemy", { health: 4 }), health: 4, ready: false, entered: 0, buffs: [] };
    bot.board.push(target);
    player.energy = 7;
    const cardId = player.hand[0].id;
    expect(practiceChoices(game, "player").filter((choice) => choice.cardId === cardId)).toEqual([{ kind: "play", cardId, cost: 6 }]);
    player.energy = 8;
    expect(practiceChoices(game, "player").some((choice) => choice.targetId === target.id)).toBe(false);
    target.health = 3;
    play(game, "player", target.id);
    expect(player.energy).toBe(0);
    expect(bot.board).toHaveLength(0);
  });

  it("takes supply damage together at the end of the round and can draw", () => {
    const game = setup();
    game.seats.player.deck = [];
    game.seats.bot.deck = [];
    pass(game, "player");
    expect(game.seats.bot.supplyDamage).toBe(2);
    expect(game.seats.bot.health).toBe(30);
    pass(game, "bot");
    expect(game.seats.bot.health).toBe(28);
    expect(game.seats.player.supplyDamage).toBe(2);
    game.seats.player.health = 2;
    game.seats.bot.health = 3;
    pass(game, "player");
    expect(game.seats.bot.supplyDamage).toBe(3);
    pass(game, "bot");
    expect(game.result).toEqual({ winner: "draw", reason: "supply" });
  });

  it("removes both dead units first, then triggers a death effect once", () => {
    const game = setup(card("Berserker", { abilities: [effect({
      name: "Death Rage", trigger: AbilityTrigger.ON_DEATH, target: AbilityTarget.ALL_ENEMIES, value: 4,
    })] }), card("Enemy"));
    const first = play(game, "player");
    pass(game, "player");
    const target = play(game, "bot");
    game.seats.bot.energy = 1;
    play(game, "bot");
    pass(game, "bot");
    expect(applyPracticeMove(game, "player", { kind: "attack", cardId: first, targetId: target })).toBe(true);
    expect(game.seats.bot.board).toHaveLength(0);
    expect(game.seats.bot.discard).toHaveLength(2);
    expect(game.seats.player.discard).toHaveLength(1);
    expect(game.log.filter((line) => line.includes("Death Rage"))).toHaveLength(1);
  });

  it("gives control back after the bot turn and projects only the player's private hand", () => {
    const game = setup();
    const hiddenIds = [...game.seats.bot.hand, ...game.seats.bot.deck].map(({ id }) => id);
    const view = practiceView(game);
    expect(view.bot).not.toHaveProperty("hand");
    expect(view.player).not.toHaveProperty("deck");
    expect(hiddenIds.every((id) => !JSON.stringify(view).includes(id))).toBe(true);
    pass(game, "player");
    runPracticeBot(game);
    expect(game.active).toBe("player");
    expect(game.round).toBe(2);
    expect(game.seats.bot.board).toHaveLength(1);
  });

  it("expires buffs at the end of the expected owner's turn", () => {
    const game = setup(card("Wu Scout", { abilities: [
      effect({ effect: AbilityEffect.BUFF_ATTACK, target: AbilityTarget.SELF, value: 2, duration: 2 }),
    ] }));
    const scout = play(game, "player");
    expect(practiceView(game).player.board[0].attack).toBe(4);
    for (let round = 2; round <= 4; round++) {
      pass(game, "player");
      pass(game, "bot");
      expect(game.seats.player.board[0].id).toBe(scout);
      expect(practiceView(game).player.board[0].attack).toBe(round <= 3 ? 4 : 2);
    }
  });
});
