import { z } from 'zod';
// Factions
export var Faction;
(function (Faction) {
    Faction["WEI"] = "Wei";
    Faction["SHU"] = "Shu";
    Faction["WU"] = "Wu";
    Faction["NEUTRAL"] = "Neutral";
})(Faction || (Faction = {}));
// Card Types
export var CardType;
(function (CardType) {
    CardType["GENERAL"] = "General";
    CardType["SOLDIER"] = "Soldier";
    CardType["STRATAGEM"] = "Stratagem";
    CardType["EQUIPMENT"] = "Equipment";
})(CardType || (CardType = {}));
// Card Rarity
export var CardRarity;
(function (CardRarity) {
    CardRarity["COMMON"] = "Common";
    CardRarity["UNCOMMON"] = "Uncommon";
    CardRarity["RARE"] = "Rare";
    CardRarity["EPIC"] = "Epic";
    CardRarity["LEGENDARY"] = "Legendary";
})(CardRarity || (CardRarity = {}));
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
