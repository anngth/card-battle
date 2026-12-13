import type { PracticeGame } from "./rules";

export type PracticeSession = { game: PracticeGame; touched: number };

export function oldestFinishedSession(sessions: ReadonlyMap<string, PracticeSession>): string | undefined {
  let oldest: { userId: string; touched: number } | undefined;
  for (const [userId, { game, touched }] of sessions) {
    if (game.result && (!oldest || touched < oldest.touched)) oldest = { userId, touched };
  }
  return oldest?.userId;
}
