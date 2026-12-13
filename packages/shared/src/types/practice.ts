import { z } from "zod";
import type { Card, Faction } from "./cards";

export const PRACTICE_RULES = {
  deckSize: 20,
  baseHealth: 30,
  openingHand: 5,
  handLimit: 7,
  boardLimit: 6,
  energyLimit: 10,
} as const;

export const practiceMoveSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("play"), cardId: z.string().uuid(), targetId: z.string().uuid().optional() }),
  z.object({ kind: z.literal("attack"), cardId: z.string().uuid(), targetId: z.union([z.literal("commander"), z.string().uuid()]) }),
  z.object({ kind: z.literal("pass") }),
  z.object({ kind: z.literal("surrender") }),
]);

export type PracticeMove = z.infer<typeof practiceMoveSchema>;
export type PracticeChoice = Extract<PracticeMove, { cardId: string }> & { cost?: number };
export type PracticeSeat = "player" | "bot";

export interface PracticeCard extends Pick<Card, "id" | "name" | "type" | "faction" | "attack" | "defense" | "health" | "energyCost"> {
  maxHealth: number;
  description: string;
  ready: boolean;
  guard: boolean;
}

export interface PracticeSideView {
  name: string;
  faction: Faction;
  health: number;
  energy: number;
  deckCount: number;
  handCount: number;
  discardCount: number;
  shortages: number;
  board: PracticeCard[];
}

export interface PracticeResult {
  winner: PracticeSeat | "draw";
  reason: "combat" | "supply" | "surrender";
}

export type PracticeLogEntry =
  | { kind: "supplyDue"; side: PracticeSeat }
  | { kind: "drawLog" | "fullHandLog" | "supplyDamageLog"; side: PracticeSeat; count: number }
  | { kind: "turnLog"; side: PracticeSeat; round: number }
  | { kind: "playLog"; side: PracticeSeat; card: string }
  | { kind: "fallen"; card: string }
  | { kind: "triggerLog"; card: string; skill: string }
  | { kind: "attackLog"; card: string; target: string; commander?: PracticeSeat };

export interface PracticeView {
  id: string;
  revision: number;
  deckId: string;
  deckName: string;
  round: number;
  active: PracticeSeat;
  player: PracticeSideView;
  bot: PracticeSideView;
  hand: PracticeCard[];
  choices: PracticeChoice[];
  log: string[];
  logEntries?: PracticeLogEntry[];
  result: PracticeResult | null;
}
