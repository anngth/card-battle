import type { BattlePlayer, BattlePlayerView, BattleState, BattleView } from "@tk/shared";

export function toBattleView(battle: BattleState, viewerId: string): BattleView {
  const playerView = (player: BattlePlayer): BattlePlayerView => ({
    userId: player.userId,
    username: player.username,
    health: player.health,
    energy: player.energy,
    board: player.board,
    graveyard: player.graveyard,
    handCount: player.hand.length,
    ...(player.userId === viewerId && { hand: player.hand }),
  });

  return {
    ...battle,
    player1: playerView(battle.player1),
    player2: playerView(battle.player2),
  };
}
