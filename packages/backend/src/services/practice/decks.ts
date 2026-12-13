import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { AbilityDefinitionSchema, AbilityEffect, CardType, Faction, PRACTICE_RULES } from "@tk/shared";
import { db } from "../../db/init";
import { cards, decks, userCards, users } from "../../db/schema";
import type { Card, Deck } from "../../db/types";
import type { PracticeDefinition } from "./rules";

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type CatalogReader = Transaction | typeof db;

const neutral = ["Village Militia", "Frontier Scout", "River Guards", "Mountain Archers", "Caravan Escort"];
const recipes = {
  [Faction.WEI]: ["Cao Cao", "Wei Cavalry", "Wei Archer", "Wei Berserker", "Wei War Drummer"],
  [Faction.SHU]: ["Liu Bei", "Shu Spearman", "Shu Healer", "Shu Strategist", "Shu Guardian"],
  [Faction.WU]: ["Sun Ce", "Wu Naval Unit", "Wu Scout", "Ambush", "Wu Assassin"],
};
const factions = [Faction.WEI, Faction.SHU, Faction.WU] as const;
export type PlayableFaction = typeof factions[number];

export function starterFaction(faction: string): PlayableFaction {
  return factions.find((value) => value === faction) ?? Faction.SHU;
}

const practiceAbility = AbilityDefinitionSchema.extend({ duration: z.number().int().min(1).max(99).optional() });
const supported = new Set([
  AbilityEffect.DAMAGE, AbilityEffect.HEAL, AbilityEffect.BUFF_ATTACK,
  AbilityEffect.BUFF_DEFENSE, AbilityEffect.DRAW_CARD, AbilityEffect.DESTROY,
]);

function definition(card: Card): PracticeDefinition | null {
  const type = z.enum(CardType).safeParse(card.type);
  const faction = z.enum(Faction).safeParse(card.faction);
  const abilities = z.array(practiceAbility).safeParse(card.abilities ?? []);
  if (!type.success || type.data === CardType.EQUIPMENT || !faction.success || !abilities.success ||
      abilities.data.some(({ effect }) => !supported.has(effect))) return null;
  const { id, name, energyCost, attack, defense, health, flavorText } = card;
  if (energyCost < 0 || energyCost > PRACTICE_RULES.energyLimit || (type.data !== CardType.STRATAGEM && health <= 0)) return null;

  return {
    id, name, energyCost, attack, defense, health, type: type.data, faction: faction.data,
    abilities: abilities.data.map((ability) => {
      if (name === "Cao Cao" && ability.name === "Tyranny") {
        return { ...ability, description: "Draw 2 cards when Cao Cao is defeated." };
      }
      if (name === "Wu Assassin" && ability.name === "Execute") {
        return { ...ability, description: "Optional on play: spend 2 extra energy to defeat an enemy with 3 or less health." };
      }
      return ability;
    }),
    flavorText: flavorText ?? undefined,
    guard: name === "Shu Guardian" && faction.data === Faction.SHU,
  };
}

export async function starterCards(reader: CatalogReader, faction: PlayableFaction): Promise<PracticeDefinition[]> {
  const recipe = [...neutral.map((name) => ({ name, faction: Faction.NEUTRAL })),
    ...recipes[faction].map((name) => ({ name, faction }))];
  const rows = await reader.select().from(cards).where(inArray(cards.name, recipe.map(({ name }) => name))).orderBy(cards.id);
  return recipe.flatMap((entry) => {
    const found = rows.find((row) => row.name === entry.name && row.faction === entry.faction);
    const card = found && definition(found);
    if (!card) throw new Error(`Practice starter card unavailable: ${entry.name}`);
    return [card, card];
  });
}

export async function provisionStarter(tx: Transaction, userId: string, faction: PlayableFaction, copies = 2): Promise<Deck> {
  // Serialize provisioning for this account, including retries from another tab.
  await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
  const ids = (await starterCards(tx, faction)).map(({ id }) => id);
  const distinct = [...new Set(ids)];
  await tx.insert(userCards).values(distinct.map((cardId) => ({ userId, cardId, quantity: copies })))
    .onConflictDoUpdate({
      target: [userCards.userId, userCards.cardId],
      set: { quantity: sql`GREATEST(${userCards.quantity}, EXCLUDED.quantity)` },
      setWhere: sql`${userCards.quantity} IS NULL OR ${userCards.quantity} < EXCLUDED.quantity`,
    });

  const owned = await tx.select().from(decks).where(and(eq(decks.userId, userId), eq(decks.faction, faction)));
  const sortedIds = [...ids].sort().join(",");
  const existing = owned.find((deck) => [...deck.cards].sort().join(",") === sortedIds);
  if (existing) return existing;
  const [starter] = await tx.insert(decks).values({ userId, name: `${faction} Starter`, faction, cards: ids }).returning();
  return starter;
}

export async function practiceDeck(userId: string, deck: Deck): Promise<PracticeDefinition[] | null> {
  if (deck.cards.length !== PRACTICE_RULES.deckSize || deck.cards.some((id) => !z.uuid().safeParse(id).success)) return null;
  const rows = await db.select({ card: cards, quantity: userCards.quantity })
    .from(userCards).innerJoin(cards, eq(cards.id, userCards.cardId))
    .where(and(eq(userCards.userId, userId), inArray(userCards.cardId, deck.cards)));
  const pool = new Map(rows.map(({ card, quantity }) => [card.id, { card: definition(card), remaining: Math.min(2, quantity ?? 0) }]));
  const list: PracticeDefinition[] = [];
  for (const id of deck.cards) {
    const row = pool.get(id);
    if (!row?.card || row.remaining <= 0 || (row.card.faction !== Faction.NEUTRAL && row.card.faction !== deck.faction)) return null;
    row.remaining--;
    list.push(row.card);
  }
  return list;
}
