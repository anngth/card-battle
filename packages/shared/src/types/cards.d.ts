import { z } from 'zod';
export declare enum Faction {
    WEI = "Wei",
    SHU = "Shu",
    WU = "Wu",
    NEUTRAL = "Neutral"
}
export declare enum CardType {
    GENERAL = "General",
    SOLDIER = "Soldier",
    STRATAGEM = "Stratagem",
    EQUIPMENT = "Equipment"
}
export declare enum CardRarity {
    COMMON = "Common",
    UNCOMMON = "Uncommon",
    RARE = "Rare",
    EPIC = "Epic",
    LEGENDARY = "Legendary"
}
export interface CardAbility {
    id: string;
    name: string;
    description: string;
    energyCost: number;
    effect: string;
}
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
}
export declare const CardAbilitySchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    description: z.ZodString;
    energyCost: z.ZodNumber;
    effect: z.ZodString;
}, "strip", z.ZodTypeAny, {
    id: string;
    name: string;
    description: string;
    energyCost: number;
    effect: string;
}, {
    id: string;
    name: string;
    description: string;
    energyCost: number;
    effect: string;
}>;
export declare const CardSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    type: z.ZodNativeEnum<typeof CardType>;
    faction: z.ZodNativeEnum<typeof Faction>;
    rarity: z.ZodNativeEnum<typeof CardRarity>;
    energyCost: z.ZodNumber;
    attack: z.ZodNumber;
    defense: z.ZodNumber;
    health: z.ZodNumber;
    morale: z.ZodNumber;
    abilities: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        description: z.ZodString;
        energyCost: z.ZodNumber;
        effect: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        id: string;
        name: string;
        description: string;
        energyCost: number;
        effect: string;
    }, {
        id: string;
        name: string;
        description: string;
        energyCost: number;
        effect: string;
    }>, "many">;
    imageUrl: z.ZodOptional<z.ZodString>;
    flavorText: z.ZodOptional<z.ZodString>;
    era: z.ZodEnum<["Early", "Mid", "Late"]>;
}, "strip", z.ZodTypeAny, {
    id: string;
    name: string;
    energyCost: number;
    type: CardType;
    faction: Faction;
    rarity: CardRarity;
    attack: number;
    defense: number;
    health: number;
    morale: number;
    abilities: {
        id: string;
        name: string;
        description: string;
        energyCost: number;
        effect: string;
    }[];
    era: "Early" | "Mid" | "Late";
    imageUrl?: string | undefined;
    flavorText?: string | undefined;
}, {
    id: string;
    name: string;
    energyCost: number;
    type: CardType;
    faction: Faction;
    rarity: CardRarity;
    attack: number;
    defense: number;
    health: number;
    morale: number;
    abilities: {
        id: string;
        name: string;
        description: string;
        energyCost: number;
        effect: string;
    }[];
    era: "Early" | "Mid" | "Late";
    imageUrl?: string | undefined;
    flavorText?: string | undefined;
}>;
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
export interface Deck {
    id: string;
    userId: string;
    name: string;
    faction: Faction;
    cards: string[];
    createdAt: Date;
    lastModified: Date;
    winRate: number;
    usageCount: number;
}
export declare const DeckSchema: z.ZodObject<{
    id: z.ZodOptional<z.ZodString>;
    userId: z.ZodString;
    name: z.ZodString;
    faction: z.ZodNativeEnum<typeof Faction>;
    cards: z.ZodArray<z.ZodString, "many">;
    createdAt: z.ZodOptional<z.ZodDate>;
    lastModified: z.ZodOptional<z.ZodDate>;
    winRate: z.ZodOptional<z.ZodNumber>;
    usageCount: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    name: string;
    faction: Faction;
    userId: string;
    cards: string[];
    id?: string | undefined;
    createdAt?: Date | undefined;
    lastModified?: Date | undefined;
    winRate?: number | undefined;
    usageCount?: number | undefined;
}, {
    name: string;
    faction: Faction;
    userId: string;
    cards: string[];
    id?: string | undefined;
    createdAt?: Date | undefined;
    lastModified?: Date | undefined;
    winRate?: number | undefined;
    usageCount?: number | undefined;
}>;
