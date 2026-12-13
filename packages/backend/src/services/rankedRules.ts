import { randomInt } from "node:crypto";
import {
  AbilityEffect, AbilityTarget, AbilityTrigger, CardType, GAME_CONFIG,
  type AbilityDefinition, type BattlePlayer, type Card, type RankedPlayOption,
} from "@tk/shared";
import { config } from "../config";

export function getCardAbilities(card: Card, trigger: AbilityTrigger): AbilityDefinition[] {
  return (card.abilities ?? []).filter((ability) =>
    typeof ability === "object" && ability !== null && (ability as AbilityDefinition).trigger === trigger,
  ) as AbilityDefinition[];
}

type RankedCardPlay = RankedPlayOption & { abilities: AbilityDefinition[] };

export function getRankedCardPlays(card: Card, player: BattlePlayer, enemyBoard: Card[]): RankedCardPlay[] {
  const stratagem = card.type === CardType.STRATAGEM;
  if (player.energy < card.energyCost || (!stratagem && player.board.length >= config.game.maxBoardSize)) return [];

  const onPlay = getCardAbilities(card, AbilityTrigger.ON_PLAY);
  const targeted = onPlay.filter((ability) => ability.target === AbilityTarget.SINGLE_ENEMY);
  const plays: RankedCardPlay[] = [];
  if (!stratagem || targeted.length === 0) {
    plays.push({ cardId: card.id, cost: card.energyCost,
      abilities: onPlay.filter((ability) => ability.target !== AbilityTarget.SINGLE_ENEMY) });
  }
  if (!targeted.length) return plays;

  for (const enemy of enemyBoard) {
    if (enemy.health <= 0) continue;
    const eligible = targeted.filter((ability) => ability.effect !== AbilityEffect.DESTROY || enemy.health <= 3);
    if (!eligible.length) continue;
    const cost = eligible.reduce((total, ability) => total + (ability.energyCost ?? 0), card.energyCost);
    if (cost > player.energy) continue;
    plays.push({ cardId: card.id, targetId: enemy.id, cost,
      abilities: onPlay.filter((ability) => ability.target !== AbilityTarget.SINGLE_ENEMY || eligible.includes(ability)) });
  }
  return plays;
}

export function dealRankedDeck(cards: Card[], pick = (count: number) => randomInt(count)) {
  const deck = [...cards];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = pick(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const size = GAME_CONFIG.INITIAL_HAND_SIZE;
  if (!deck.slice(0, size).some((card) => card.energyCost <= 1)) {
    const cheap = deck.findIndex((card) => card.energyCost <= 1);
    if (cheap >= size) {
      const slot = pick(size);
      [deck[slot], deck[cheap]] = [deck[cheap], deck[slot]];
    }
  }
  return { hand: deck.splice(0, size), deck };
}

export function beginRankedTurn(player: BattlePlayer, turnNumber: number) {
  player.spentAttackers = [];
  player.energy = Math.min(GAME_CONFIG.MAX_ENERGY, Math.ceil(turnNumber / 2));
  if (!player.deck) return;
  const next = player.deck.shift();
  if (!next) {
    player.shortages = (player.shortages ?? 0) + 1;
    player.health = Math.max(0, player.health - player.shortages);
  } else if (player.hand.length >= GAME_CONFIG.MAX_HAND_SIZE) {
    player.graveyard.push(next);
  } else {
    player.hand.push(next);
  }
}

export function canRankedAttack(player: BattlePlayer, card: Card) {
  return card.attack > 0 && card.health > 0 && !player.spentAttackers?.includes(card.id);
}
