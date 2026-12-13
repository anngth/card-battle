import { z } from 'zod';
import type { ActiveEffect } from './abilities';

// Factions
export enum Faction {
  WEI = 'Wei',
  SHU = 'Shu',
  WU = 'Wu',
  NEUTRAL = 'Neutral'
}

// Card Types
export enum CardType {
  GENERAL = 'General',
  SOLDIER = 'Soldier',
  ADVISOR = 'Advisor',
  STRATAGEM = 'Stratagem',
  EQUIPMENT = 'Equipment'
}

// Card Rarity
export enum CardRarity {
  COMMON = 'Common',
  UNCOMMON = 'Uncommon',
  RARE = 'Rare',
  EPIC = 'Epic',
  LEGENDARY = 'Legendary'
}

// Card Ability
export interface CardAbility {
  id: string;
  name: string;
  description: string;
  energyCost: number;
  effect: string; // JSON serialized effect
}

// Card Interface
export interface Card {
  id: string;
  name: string;
  type: CardType;
  faction: Faction;
  rarity: CardRarity;
  energyCost: number;
  attack: number;
  defense: number;
  health: number;
  morale: number;
  abilities: CardAbility[];
  imageUrl?: string;
  flavorText?: string;
  era: 'Early' | 'Mid' | 'Late';
  activeEffects?: ActiveEffect[];
  maxHealth?: number;
}

// Zod Schemas for validation
export const CardAbilitySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  energyCost: z.number().min(0).max(10),
  effect: z.string()
});

export const CardSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(100),
  type: z.nativeEnum(CardType),
  faction: z.nativeEnum(Faction),
  rarity: z.nativeEnum(CardRarity),
  energyCost: z.number().min(1).max(8),
  attack: z.number().min(0).max(10),
  defense: z.number().min(0).max(10),
  health: z.number().min(0).max(10),
  morale: z.number().min(0).max(10),
  abilities: z.array(CardAbilitySchema),
  imageUrl: z.string().url().optional(),
  flavorText: z.string().optional(),
  era: z.enum(['Early', 'Mid', 'Late'])
});

// User Card (owned by player)
export interface UserCard {
  id: string;
  userId: string;
  cardId: string;
  quantity: number;
  level: number;
  awakened: boolean;
  transcended: boolean;
  acquiredAt: Date;
}

// Deck
export interface Deck {
  id: string;
  userId: string;
  name: string;
  faction: Faction;
  cards: string[]; // Card IDs
  createdAt: Date;
  lastModified: Date;
  winRate: number;
  usageCount: number;
}

export const DeckSchema = z.object({
  id: z.string().optional(),
  userId: z.string(),
  name: z.string().min(1).max(50),
  faction: z.nativeEnum(Faction),
  cards: z.array(z.string()).min(20).max(30),
  createdAt: z.date().optional(),
  lastModified: z.date().optional(),
  winRate: z.number().optional(),
  usageCount: z.number().optional()
});
