import { BattleStatus, type BattlePlayer, type BattlePlayerView, type BattleState, type BattleView } from "@tk/shared";

import { canRankedAttack, getRankedCardPlays } from "./rankedRules";

export function toBattleView(battle: BattleState, viewerId: string): BattleView {
  const playerView = (player: BattlePlayer): BattlePlayerView => ({
    userId: player.userId,
    username: player.username,
    health: player.health,
    energy: player.energy,
    board: player.board,
    graveyard: player.graveyard,
    handCount: player.hand.length,
    ...(player.deck && { deckCount: player.deck.length, shortages: player.shortages ?? 0,
      readyAttackers: player.board.filter((card) => canRankedAttack(player, card)).map(({ id }) => id) }),
    ...(player.userId === viewerId && { hand: player.hand }),
  });

  const [active, opponent] = battle.currentTurn === 1 ? [battle.player1, battle.player2] : [battle.player2, battle.player1];
  const canPlay = battle.status === BattleStatus.IN_PROGRESS && active.userId === viewerId;
  return {
    ...battle,
    player1: playerView(battle.player1),
    player2: playerView(battle.player2),
    ...(canPlay && { playOptions: active.hand.flatMap((card) =>
      getRankedCardPlays(card, active, opponent.board).map(({ abilities: _abilities, ...option }) => option)) }),
  };
}
