import { db, type DbLogger } from "./init";
import { cards } from "./schema";
import { count } from "drizzle-orm";
import {
  AbilityTrigger,
  AbilityTarget,
  AbilityEffect,
  StackBehavior,
} from "@tk/shared";
import { v4 as uuidv4 } from "uuid";

export async function seedStarterCards(
  logger: Pick<DbLogger, "info"> = { info: (msg) => console.log(msg) }
) {
  logger.info("Checking for starter cards...");

  // Check if cards already exist
  const [result] = await db.select({ count: count() }).from(cards);

  if (result.count > 0) {
    logger.info(`${result.count} cards already exist, skipping seed`);
    return;
  }

  logger.info("Inserting starter cards...");

  const starterCards = [
    // Wei Generals
    {
      name: "Cao Cao",
      type: "General",
      faction: "Wei",
      rarity: "Legendary",
      energyCost: 8,
      attack: 9,
      defense: 7,
      health: 8,
      morale: 9,
      abilities: [
        {
          id: uuidv4(),
          name: "Tyranny",
          description: "Draw 2 cards when an enemy unit dies",
          trigger: AbilityTrigger.ON_DEATH,
          target: AbilityTarget.PLAYER,
          effect: AbilityEffect.DRAW_CARD,
          value: 2,
        },
      ],
      flavorText: "I prefer practical control to idealistic fantasies.",
      era: "Mid",
    },
    {
      name: "Liu Bei",
      type: "General",
      faction: "Shu",
      rarity: "Legendary",
      energyCost: 7,
      attack: 7,
      defense: 8,
      health: 9,
      morale: 10,
      abilities: [
        {
          id: uuidv4(),
          name: "Benevolence",
          description: "Restore 3 HP to all friendly units when played",
          trigger: AbilityTrigger.ON_PLAY,
          target: AbilityTarget.ALL_ALLIES,
          effect: AbilityEffect.HEAL,
          value: 3,
        },
      ],
      flavorText: "Benevolence and righteousness shall guide my path.",
      era: "Mid",
    },
    {
      name: "Sun Ce",
      type: "General",
      faction: "Wu",
      rarity: "Legendary",
      energyCost: 7,
      attack: 8,
      defense: 6,
      health: 7,
      morale: 8,
      abilities: [
        {
          id: uuidv4(),
          name: "Naval Superiority",
          description: "Deal 2 damage to all enemies when played",
          trigger: AbilityTrigger.ON_PLAY,
          target: AbilityTarget.ALL_ENEMIES,
          effect: AbilityEffect.DAMAGE,
          value: 2,
        },
      ],
      flavorText: "The rivers are our domain.",
      era: "Early",
    },
    // Wei Soldiers
    {
      name: "Wei Cavalry",
      type: "Soldier",
      faction: "Wei",
      rarity: "Common",
      energyCost: 4,
      attack: 6,
      defense: 4,
      health: 5,
      morale: 6,
      abilities: [
        {
          id: uuidv4(),
          name: "Charge",
          description: "Deal 3 damage to target enemy on attack",
          trigger: AbilityTrigger.ON_ATTACK,
          target: AbilityTarget.SINGLE_ENEMY,
          effect: AbilityEffect.DAMAGE,
          value: 3,
        },
      ],
      flavorText: "Swift strike, crushing victory.",
      era: "Mid",
    },
    {
      name: "Wei Archer",
      type: "Soldier",
      faction: "Wei",
      rarity: "Common",
      energyCost: 3,
      attack: 5,
      defense: 3,
      health: 4,
      morale: 5,
      abilities: [],
      flavorText: "Our arrows blot out the sun.",
      era: "Mid",
    },
    // Shu Soldiers
    {
      name: "Shu Spearman",
      type: "Soldier",
      faction: "Shu",
      rarity: "Common",
      energyCost: 3,
      attack: 4,
      defense: 5,
      health: 6,
      morale: 6,
      abilities: [
        {
          id: uuidv4(),
          name: "Defensive Stance",
          description: "+2 Defense while on board",
          trigger: AbilityTrigger.PASSIVE,
          target: AbilityTarget.SELF,
          effect: AbilityEffect.BUFF_DEFENSE,
          value: 2,
          duration: 99, // Permanent while on board
          stackBehavior: StackBehavior.IGNORE,
        },
      ],
      flavorText: "We stand united.",
      era: "Mid",
    },
    {
      name: "Shu Healer",
      type: "Soldier",
      faction: "Shu",
      rarity: "Uncommon",
      energyCost: 4,
      attack: 2,
      defense: 4,
      health: 5,
      morale: 7,
      abilities: [
        {
          id: uuidv4(),
          name: "Healing Touch",
          description: "Restore 3 HP to all allies at turn end",
          trigger: AbilityTrigger.ON_TURN_END,
          target: AbilityTarget.ALL_ALLIES,
          effect: AbilityEffect.HEAL,
          value: 3,
        },
      ],
      flavorText: "Compassion is our strength.",
      era: "Mid",
    },
    // Wu Soldiers
    {
      name: "Wu Naval Unit",
      type: "Soldier",
      faction: "Wu",
      rarity: "Common",
      energyCost: 4,
      attack: 5,
      defense: 4,
      health: 5,
      morale: 6,
      abilities: [
        {
          id: uuidv4(),
          name: "Tidal Wave",
          description: "Deal 1 damage to all enemies at turn start",
          trigger: AbilityTrigger.ON_TURN_START,
          target: AbilityTarget.ALL_ENEMIES,
          effect: AbilityEffect.DAMAGE,
          value: 1,
        },
      ],
      flavorText: "Masters of the waters.",
      era: "Mid",
    },
    {
      name: "Wu Scout",
      type: "Soldier",
      faction: "Wu",
      rarity: "Common",
      energyCost: 2,
      attack: 3,
      defense: 2,
      health: 3,
      morale: 4,
      abilities: [
        {
          id: uuidv4(),
          name: "Quick Strike",
          description: "+2 Attack on play",
          trigger: AbilityTrigger.ON_PLAY,
          target: AbilityTarget.SELF,
          effect: AbilityEffect.BUFF_ATTACK,
          value: 2,
          duration: 2,
          stackBehavior: StackBehavior.REFRESH,
        },
      ],
      flavorText: "Unseen, unstoppable.",
      era: "Mid",
    },
    // Stratagems
    {
      name: "Ambush",
      type: "Stratagem",
      faction: "Wu",
      rarity: "Rare",
      energyCost: 3,
      attack: 0,
      defense: 0,
      health: 0,
      morale: 0,
      abilities: [
        {
          id: uuidv4(),
          name: "Surprise Attack",
          description: "Deal 5 damage to target enemy",
          trigger: AbilityTrigger.ON_PLAY,
          target: AbilityTarget.SINGLE_ENEMY,
          effect: AbilityEffect.DAMAGE,
          value: 5,
        },
      ],
      flavorText: "The best battle is won without being seen.",
      era: "Mid",
    },
    // New cards with various ability types
    {
      name: "Wei Berserker",
      type: "Soldier",
      faction: "Wei",
      rarity: "Rare",
      energyCost: 5,
      attack: 7,
      defense: 2,
      health: 6,
      morale: 5,
      abilities: [
        {
          id: uuidv4(),
          name: "Death Rage",
          description: "Deal 4 damage to all enemies on death",
          trigger: AbilityTrigger.ON_DEATH,
          target: AbilityTarget.ALL_ENEMIES,
          effect: AbilityEffect.DAMAGE,
          value: 4,
        },
      ],
      flavorText: "Even in death, I strike.",
      era: "Mid",
    },
    {
      name: "Shu Strategist",
      type: "Advisor",
      faction: "Shu",
      rarity: "Epic",
      energyCost: 5,
      attack: 3,
      defense: 5,
      health: 6,
      morale: 8,
      abilities: [
        {
          id: uuidv4(),
          name: "Tactical Insight",
          description: "Draw 1 card when played",
          trigger: AbilityTrigger.ON_PLAY,
          target: AbilityTarget.PLAYER,
          effect: AbilityEffect.DRAW_CARD,
          value: 1,
        },
      ],
      flavorText: "Knowledge is the greatest weapon.",
      era: "Mid",
    },
    {
      name: "Wu Assassin",
      type: "Soldier",
      faction: "Wu",
      rarity: "Epic",
      energyCost: 6,
      attack: 8,
      defense: 3,
      health: 5,
      morale: 6,
      abilities: [
        {
          id: uuidv4(),
          name: "Execute",
          description: "Destroy target enemy with 3 or less health",
          trigger: AbilityTrigger.ON_PLAY,
          target: AbilityTarget.SINGLE_ENEMY,
          effect: AbilityEffect.DESTROY,
          value: 1,
          energyCost: 2,
          cooldown: 2,
        },
      ],
      flavorText: "One strike, one kill.",
      era: "Mid",
    },
    {
      name: "Wei War Drummer",
      type: "Soldier",
      faction: "Wei",
      rarity: "Uncommon",
      energyCost: 3,
      attack: 2,
      defense: 3,
      health: 4,
      morale: 7,
      abilities: [
        {
          id: uuidv4(),
          name: "Battle Cry",
          description: "+1 Attack to all allies while on board",
          trigger: AbilityTrigger.PASSIVE,
          target: AbilityTarget.ALL_ALLIES,
          effect: AbilityEffect.BUFF_ATTACK,
          value: 1,
          duration: 99,
          stackBehavior: StackBehavior.IGNORE,
        },
      ],
      flavorText: "The drums of war echo across the battlefield.",
      era: "Mid",
    },
    {
      name: "Shu Guardian",
      type: "Soldier",
      faction: "Shu",
      rarity: "Rare",
      energyCost: 4,
      attack: 3,
      defense: 7,
      health: 8,
      morale: 8,
      abilities: [
        {
          id: uuidv4(),
          name: "Shield Wall",
          description: "+2 Defense to all allies when played",
          trigger: AbilityTrigger.ON_PLAY,
          target: AbilityTarget.ALL_ALLIES,
          effect: AbilityEffect.BUFF_DEFENSE,
          value: 2,
          duration: 2,
          stackBehavior: StackBehavior.REFRESH,
        },
      ],
      flavorText: "None shall pass while I stand.",
      era: "Mid",
    },
  ];

  await db.insert(cards).values(starterCards);

  logger.info(`Inserted ${starterCards.length} starter cards`);
}
