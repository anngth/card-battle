import { randomInt, randomUUID } from "node:crypto";
import {
  AbilityEffect, AbilityTarget, AbilityTrigger, CardType, PRACTICE_RULES, calculateDamage,
  type AbilityDefinition, type Card, type Faction, type PracticeCard, type PracticeChoice,
  type PracticeLogEntry, type PracticeMove, type PracticeResult, type PracticeSeat, type PracticeView,
} from "@tk/shared";

export type PracticeDefinition = Pick<Card, "id" | "name" | "type" | "faction" | "energyCost" | "attack" | "defense" | "health"> & {
  abilities: AbilityDefinition[];
  flavorText?: string;
  guard: boolean;
};

type Piece = { id: string; definition: PracticeDefinition };
type Buff = { owner: PracticeSeat; stat: "attack" | "defense"; amount: number; lastRound: number };
type Unit = Piece & { health: number; ready: boolean; entered: number; buffs: Buff[] };
type Seat = {
  name: string;
  faction: Faction;
  health: number;
  energy: number;
  deck: Piece[];
  hand: Piece[];
  board: Unit[];
  discard: Piece[];
  shortages: number;
  supplyDamage: number;
};

export type PracticeGame = {
  id: string;
  revision: number;
  deckId: string;
  deckName: string;
  active: PracticeSeat;
  first: PracticeSeat;
  round: number;
  entryNumber: number;
  seats: Record<PracticeSeat, Seat>;
  result: PracticeResult | null;
  log: string[];
  logEntries: PracticeLogEntry[];
};

type Deck = { name: string; faction: Faction; cards: PracticeDefinition[] };
type Effect = { source: Piece; owner: PracticeSeat; ability: AbilityDefinition; targetId?: string };

const sides = ["player", "bot"] as const;
const rules = PRACTICE_RULES;
const other = (side: PracticeSeat): PracticeSeat => side === "player" ? "bot" : "player";
const isSpell = (piece: Piece) => piece.definition.type === CardType.STRATAGEM;

function log(game: PracticeGame, message: string, entry: PracticeLogEntry) {
  game.log.push(message);
  game.logEntries.push(entry);
  if (game.log.length > 18) { game.log.shift(); game.logEntries.shift(); }
}

function draw(game: PracticeGame, owner: PracticeSeat, count: number, mandatory = false) {
  const seat = game.seats[owner];
  let drawn = 0;
  let discarded = 0;
  for (let index = 0; index < count; index++) {
    const piece = seat.deck.shift();
    if (!piece) {
      if (mandatory) {
        seat.supplyDamage = ++seat.shortages + 1;
        log(game, `${seat.name} ran out of cards. Supply damage is due at the end of the round.`, { kind: "supplyDue", side: owner });
      }
      break;
    }
    if (seat.hand.length === rules.handLimit) {
      seat.discard.push(piece);
      discarded++;
    } else {
      seat.hand.push(piece);
      drawn++;
    }
  }
  if (drawn) log(game, `${seat.name} drew ${drawn} ${drawn === 1 ? "card" : "cards"}.`, { kind: "drawLog", side: owner, count: drawn });
  if (discarded) log(game, `${seat.name} discarded ${discarded} after drawing into a full hand.`, { kind: "fullHandLog", side: owner, count: discarded });
}

function stat(seat: Seat, unit: Unit, key: "attack" | "defense"): number {
  const effect = key === "attack" ? AbilityEffect.BUFF_ATTACK : AbilityEffect.BUFF_DEFENSE;
  const aura = seat.board.reduce((total, source) => total + source.definition.abilities
    .filter((ability) => ability.trigger === AbilityTrigger.PASSIVE && ability.effect === effect &&
      (ability.target === AbilityTarget.ALL_ALLIES ||
        (ability.target === AbilityTarget.SELF && source.id === unit.id)))
    .reduce((sum, ability) => sum + ability.value, 0), 0);
  return Math.max(0, unit.definition[key] + aura + unit.buffs
    .filter((buff) => buff.stat === key).reduce((sum, buff) => sum + buff.amount, 0));
}

function triggers(pieces: Piece[], owner: PracticeSeat, trigger: AbilityTrigger, targetId?: string): Effect[] {
  return pieces.flatMap((source) => source.definition.abilities
    .filter((ability) => ability.trigger === trigger)
    .map((ability) => ({ source, owner, ability, targetId })));
}

function resolve(game: PracticeGame, effects: Effect[]) {
  const queue = [...effects];
  const collectDeaths = () => {
    const dead = sides.flatMap((owner) => game.seats[owner].board
      .filter((unit) => unit.health <= 0).map((unit) => ({ owner, unit })))
      .sort((first, second) => first.unit.entered - second.unit.entered);
    for (const { owner, unit } of dead) {
      const seat = game.seats[owner];
      seat.board = seat.board.filter((piece) => piece.id !== unit.id);
      seat.discard.push(unit);
      log(game, `${unit.definition.name} was defeated.`, { kind: "fallen", card: unit.definition.name });
    }
    return dead.flatMap(({ owner, unit }) => triggers([unit], owner, AbilityTrigger.ON_DEATH));
  };

  queue.unshift(...collectDeaths());
  for (let processed = 0; queue.length; processed++) {
    if (processed >= 128) throw new Error("Practice effect limit exceeded");
    const effect = queue.shift()!;
    applyEffect(game, effect);
    queue.unshift(...collectDeaths());
  }
}

function applyEffect(game: PracticeGame, { source, owner, ability, targetId }: Effect) {
  const seat = game.seats[owner];
  const enemy = game.seats[other(owner)];
  const allies = seat.board;
  const enemies = enemy.board;
  let targets: Unit[] = [];
  switch (ability.target) {
    case AbilityTarget.SELF: targets = allies.filter((unit) => unit.id === source.id); break;
    case AbilityTarget.SINGLE_ALLY: targets = allies.filter((unit) => unit.id === targetId); break;
    case AbilityTarget.SINGLE_ENEMY: targets = enemies.filter((unit) => unit.id === targetId); break;
    case AbilityTarget.ALL_ALLIES: targets = allies; break;
    case AbilityTarget.ALL_ENEMIES: targets = enemies; break;
    case AbilityTarget.ALL_UNITS: targets = [...allies, ...enemies]; break;
  }

  if (ability.effect === AbilityEffect.DRAW_CARD) {
    log(game, `${source.definition.name} triggered ${ability.name}.`, { kind: "triggerLog", card: source.definition.name, skill: ability.name });
    draw(game, owner, ability.value);
    return;
  }

  if (!targets.length) return;
  log(game, `${source.definition.name} triggered ${ability.name}.`, { kind: "triggerLog", card: source.definition.name, skill: ability.name });
  for (const unit of targets) {
    switch (ability.effect) {
      case AbilityEffect.DAMAGE: unit.health = Math.max(0, unit.health - ability.value); break;
      case AbilityEffect.HEAL: unit.health = Math.min(unit.definition.health, unit.health + ability.value); break;
      case AbilityEffect.DESTROY: if (unit.health <= 3) unit.health = 0; break;
      case AbilityEffect.BUFF_ATTACK:
      case AbilityEffect.BUFF_DEFENSE:
        unit.buffs.push({
          owner, stat: ability.effect === AbilityEffect.BUFF_ATTACK ? "attack" : "defense",
          amount: ability.value, lastRound: game.round + (ability.duration ?? 1),
        });
        break;
    }
  }
}

function finishIfLethal(game: PracticeGame, reason: "combat" | "supply") {
  const playerLost = game.seats.player.health === 0;
  const botLost = game.seats.bot.health === 0;
  if (playerLost || botLost) {
    game.result = { winner: playerLost && botLost ? "draw" : playerLost ? "bot" : "player", reason };
    return true;
  }
  return false;
}

function beginTurn(game: PracticeGame, opening = false) {
  const owner = game.active;
  const seat = game.seats[owner];
  seat.energy = Math.min(game.round, rules.energyLimit);
  for (const unit of seat.board) unit.ready = true;
  log(game, `Round ${game.round} · ${seat.name}'s turn.`, { kind: "turnLog", side: owner, round: game.round });
  if (!opening) draw(game, owner, 1, true);
  resolve(game, triggers(seat.board, owner, AbilityTrigger.ON_TURN_START));
  finishIfLethal(game, "combat");
}

export function makePracticeGame(id: string, deckId: string, player: Deck, opponent: Deck, pickIndex = (max: number) => randomInt(max)) {
  function makeSeat(deck: Deck, name: string): Seat {
    const pile = deck.cards.map((definition) => ({ definition, id: randomUUID() }));
    for (let index = pile.length - 1; index > 0; index--) {
      const otherIndex = pickIndex(index + 1);
      [pile[index], pile[otherIndex]] = [pile[otherIndex], pile[index]];
    }
    return {
      name, faction: deck.faction, health: rules.baseHealth, energy: 0,
      hand: pile.splice(0, rules.openingHand), deck: pile,
      board: [], discard: [], shortages: 0, supplyDamage: 0,
    };
  }

  const first = sides[pickIndex(sides.length)];
  const game: PracticeGame = {
    id, revision: 0, deckId, deckName: player.name, active: first, first,
    round: 1, entryNumber: 0, result: null, log: [], logEntries: [],
    seats: { player: makeSeat(player, "You"), bot: makeSeat(opponent, `${opponent.faction} commander`) },
  };
  beginTurn(game, true);
  return game;
}

const targetedPlay = (piece: Piece) => piece.definition.abilities.find((ability) =>
  ability.trigger === AbilityTrigger.ON_PLAY && ability.target === AbilityTarget.SINGLE_ENEMY);

export function practiceChoices(game: PracticeGame, owner: PracticeSeat): PracticeChoice[] {
  if (game.result || game.active !== owner) return [];
  const seat = game.seats[owner];
  const opponent = game.seats[other(owner)];
  const choices: PracticeChoice[] = [];
  for (const piece of seat.hand) {
    if (!isSpell(piece) && seat.board.length >= rules.boardLimit) continue;
    const ability = targetedPlay(piece);
    const cost = piece.definition.energyCost;
    if ((!isSpell(piece) || !ability) && seat.energy >= cost) {
      choices.push({ kind: "play", cardId: piece.id, cost });
    }
    if (ability && seat.energy >= cost + (ability.energyCost ?? 0)) {
      for (const target of opponent.board) {
        if (ability.effect === AbilityEffect.DESTROY && target.health > 3) continue;
        choices.push({ kind: "play", cardId: piece.id, targetId: target.id, cost: cost + (ability.energyCost ?? 0) });
      }
    }
  }

  const commanderOpen = !opponent.board.some((unit) => unit.definition.guard);
  for (const unit of seat.board) {
    if (!unit.ready || stat(seat, unit, "attack") <= 0) continue;
    for (const target of opponent.board) choices.push({ kind: "attack", cardId: unit.id, targetId: target.id });
    if (commanderOpen) choices.push({ kind: "attack", cardId: unit.id, targetId: "commander" });
  }
  return choices;
}

function pass(game: PracticeGame, owner: PracticeSeat) {
  resolve(game, triggers(game.seats[owner].board, owner, AbilityTrigger.ON_TURN_END));
  if (finishIfLethal(game, "combat")) return;

  for (const side of sides) {
    for (const unit of game.seats[side].board) {
      unit.buffs = unit.buffs.filter((buff) => buff.owner !== owner || buff.lastRound > game.round);
    }
  }
  game.seats[owner].energy = 0;

  if (owner !== game.first) {
    for (const side of sides) {
      const seat = game.seats[side];
      if (seat.supplyDamage) log(game, `${seat.name} took ${seat.supplyDamage} supply damage.`, { kind: "supplyDamageLog", side, count: seat.supplyDamage });
      seat.health = Math.max(0, seat.health - seat.supplyDamage);
      seat.supplyDamage = 0;
    }
    if (finishIfLethal(game, "supply")) return;
    game.round++;
  }

  game.active = other(owner);
  beginTurn(game);
}

function attack(game: PracticeGame, owner: PracticeSeat, cardId: string, targetId: string) {
  const seat = game.seats[owner];
  const enemy = game.seats[other(owner)];
  const attacker = seat.board.find(({ id }) => id === cardId)!;
  attacker.ready = false;
  const target = enemy.board.find(({ id }) => id === targetId);
  log(game, `${attacker.definition.name} attacked ${target?.definition.name ?? enemy.name}.`, { kind: "attackLog", card: attacker.definition.name, target: target?.definition.name ?? enemy.name, ...(!target && { commander: other(owner) }) });
  resolve(game, triggers([attacker], owner, AbilityTrigger.ON_ATTACK, targetId));

  if (seat.board.includes(attacker) && (!target || enemy.board.includes(target))) {
    const power = stat(seat, attacker, "attack");
    if (!target) {
      enemy.health = Math.max(0, enemy.health - power);
    } else {
      const retaliation = stat(enemy, target, "attack");
      target.health = Math.max(0, target.health - (power > 0 ? calculateDamage(power, Math.min(10, stat(enemy, target, "defense"))) : 0));
      attacker.health = Math.max(0, attacker.health - (retaliation > 0 ? calculateDamage(retaliation, Math.min(10, stat(seat, attacker, "defense"))) : 0));
    }
    resolve(game, []);
  }
  finishIfLethal(game, "combat");
}

export function applyPracticeMove(game: PracticeGame, owner: PracticeSeat, move: PracticeMove): boolean {
  if (game.result) return false;
  if (move.kind === "surrender") {
    game.result = { winner: other(owner), reason: "surrender" };
    return true;
  }
  if (game.active !== owner) return false;
  if (move.kind === "pass") {
    pass(game, owner);
    return true;
  }

  const choice = practiceChoices(game, owner).find((candidate) =>
    candidate.kind === move.kind && candidate.cardId === move.cardId && candidate.targetId === move.targetId);
  if (!choice) return false;
  if (move.kind === "attack") {
    attack(game, owner, move.cardId, move.targetId);
    return true;
  }

  const seat = game.seats[owner];
  const [piece] = seat.hand.splice(seat.hand.findIndex(({ id }) => id === move.cardId), 1);
  seat.energy -= choice.cost ?? piece.definition.energyCost;
  if (isSpell(piece)) {
    seat.discard.push(piece);
  } else {
    seat.board.push({ ...piece, health: piece.definition.health, ready: false, entered: game.entryNumber++, buffs: [] });
  }
  log(game, `${seat.name} played ${piece.definition.name}.`, { kind: "playLog", side: owner, card: piece.definition.name });
  resolve(game, triggers([piece], owner, AbilityTrigger.ON_PLAY, move.targetId)
    .filter(({ ability }) => ability.target !== AbilityTarget.SINGLE_ENEMY || move.targetId));
  finishIfLethal(game, "combat");
  return true;
}

export function runPracticeBot(game: PracticeGame) {
  for (let action = 0; action < 20 && game.active === "bot" && !game.result; action++) {
    const choices = practiceChoices(game, "bot");
    if (!choices.length) break;
    const enemy = game.seats.player;
    const bot = game.seats.bot;
    const score = (choice: PracticeChoice) => {
      if (choice.kind === "play") return (choice.targetId ? 20 : 8) + (choice.cost ?? 0);
      const unit = bot.board.find(({ id }) => id === choice.cardId)!;
      const power = stat(bot, unit, "attack");
      if (choice.targetId === "commander") return power >= enemy.health ? 100 : 5 + power;
      const target = enemy.board.find(({ id }) => id === choice.targetId)!;
      const damage = calculateDamage(power, Math.min(10, stat(enemy, target, "defense")));
      return damage >= target.health ? 16 + (target.definition.guard ? 3 : 0) : 3 + damage;
    };
    const choice = choices.reduce((best, next) => score(next) > score(best) ? next : best);
    applyPracticeMove(game, "bot", choice);
  }
  if (game.active === "bot" && !game.result) applyPracticeMove(game, "bot", { kind: "pass" });
}

export function practiceView(game: PracticeGame): PracticeView {
  function cardView(piece: Piece, seat: Seat, unit?: Unit): PracticeCard {
    const { name, type, faction, attack, defense, health, energyCost, abilities, flavorText, guard } = piece.definition;
    return {
      id: piece.id, name, type, faction, health: unit?.health ?? health, maxHealth: health, energyCost, guard,
      attack: unit ? stat(seat, unit, "attack") : attack,
      defense: unit ? stat(seat, unit, "defense") : defense,
      description: abilities[0]?.description ?? flavorText ?? "",
      ready: Boolean(unit?.ready && stat(seat, unit, "attack") > 0),
    };
  }

  function sideView(seat: Seat) {
    return {
      name: seat.name, faction: seat.faction, health: seat.health, energy: seat.energy, shortages: seat.shortages,
      deckCount: seat.deck.length, discardCount: seat.discard.length, handCount: seat.hand.length,
      board: seat.board.map((unit) => cardView(unit, seat, unit)),
    };
  }

  return {
    id: game.id, revision: game.revision, deckId: game.deckId, deckName: game.deckName, round: game.round,
    active: game.active, result: game.result, player: sideView(game.seats.player), bot: sideView(game.seats.bot),
    hand: game.seats.player.hand.map((piece) => cardView(piece, game.seats.player)),
    choices: practiceChoices(game, "player"), log: game.log, logEntries: game.logEntries,
  };
}
