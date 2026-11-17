import { z } from "zod";

// ============================================
// Trigger Types - When abilities activate
// ============================================
export enum AbilityTrigger {
  ON_PLAY = "ON_PLAY", // When card is played from hand
  ON_ATTACK = "ON_ATTACK", // When card attacks
  ON_DEATH = "ON_DEATH", // When card dies
  ON_TURN_START = "ON_TURN_START", // At start of owner's turn
  ON_TURN_END = "ON_TURN_END", // At end of owner's turn
  PASSIVE = "PASSIVE", // Always active while on board
}

// ============================================
// Target Types - Who the ability affects
// ============================================
export enum AbilityTarget {
  SELF = "SELF", // The card itself
  SINGLE_ALLY = "SINGLE_ALLY", // One friendly unit (requires selection)
  SINGLE_ENEMY = "SINGLE_ENEMY", // One enemy unit (requires selection)
  ALL_ALLIES = "ALL_ALLIES", // All friendly units
  ALL_ENEMIES = "ALL_ENEMIES", // All enemy units
  ALL_UNITS = "ALL_UNITS", // All units on board
  PLAYER = "PLAYER", // The card owner
  ENEMY_PLAYER = "ENEMY_PLAYER", // The opponent
}

// ============================================
// Effect Types - What the ability does
// ============================================
export enum AbilityEffect {
  DAMAGE = "DAMAGE", // Deal damage to target
  HEAL = "HEAL", // Restore health
  BUFF_ATTACK = "BUFF_ATTACK", // Increase attack
  BUFF_DEFENSE = "BUFF_DEFENSE", // Increase defense
  DEBUFF_ATTACK = "DEBUFF_ATTACK", // Decrease attack
  DEBUFF_DEFENSE = "DEBUFF_DEFENSE", // Decrease defense
  DRAW_CARD = "DRAW_CARD", // Draw cards from deck
  DESTROY = "DESTROY", // Instantly destroy target
  SUMMON = "SUMMON", // Create a new unit
}

// ============================================
// Stack Behavior for buffs/debuffs
// ============================================
export enum StackBehavior {
  REFRESH = "REFRESH", // Refresh duration, keep higher value
  STACK = "STACK", // Add values together
  REPLACE = "REPLACE", // Replace old effect entirely
  IGNORE = "IGNORE", // Don't apply if same type exists
}

// ============================================
// Priority constants for execution order
// ============================================
export const TRIGGER_PRIORITY: Record<AbilityTrigger, number> = {
  [AbilityTrigger.PASSIVE]: 100,
  [AbilityTrigger.ON_TURN_START]: 90,
  [AbilityTrigger.ON_PLAY]: 80,
  [AbilityTrigger.ON_ATTACK]: 70,
  [AbilityTrigger.ON_DEATH]: 60,
  [AbilityTrigger.ON_TURN_END]: 50,
};

// ============================================
// Ability Definition Interface
// ============================================
export interface AbilityDefinition {
  id: string;
  name: string;
  description: string;
  trigger: AbilityTrigger;
  target: AbilityTarget;
  effect: AbilityEffect;
  value: number; // Effect magnitude
  duration?: number; // For buffs/debuffs (in turns)
  energyCost?: number; // Additional energy cost
  cooldown?: number; // Turns before ability can be used again
  stackBehavior?: StackBehavior; // How this effect stacks with same type
  priority?: number; // Execution priority (higher = first)
  summonCardId?: string; // For SUMMON effect
}

// ============================================
// Active Effect on a unit
// ============================================
export interface ActiveEffect {
  id: string;
  sourceCardId: string; // Card that created this effect
  sourceAbilityId: string; // Ability that created this effect
  effect: AbilityEffect;
  value: number;
  remainingDuration: number; // Turns remaining
  appliedAt: number; // Turn number when applied
  stackBehavior: StackBehavior; // How this effect stacks
}

// ============================================
// Cooldown tracking per card ability
// ============================================
export interface AbilityCooldown {
  cardId: string;
  abilityId: string;
  remainingTurns: number;
}

// ============================================
// Ability Execution Context
// ============================================
export interface AbilityContext {
  battleId: string;
  sourceCardId: string;
  sourcePlayerId: string;
  ability: AbilityDefinition;
  selectedTargetId?: string; // For single target abilities
}

// ============================================
// Applied Effect Result
// ============================================
export interface AppliedEffect {
  targetId: string;
  targetType: "card" | "player";
  effect: AbilityEffect;
  value: number;
  actualValue: number; // After caps/modifiers
}

// ============================================
// State Change Result
// ============================================
export interface StateChange {
  type:
    | "health"
    | "attack"
    | "defense"
    | "energy"
    | "draw"
    | "summon"
    | "death";
  targetId: string;
  oldValue: number;
  newValue: number;
}

// ============================================
// Ability Execution Result
// ============================================
export interface AbilityResult {
  success: boolean;
  error?: string;
  effects: AppliedEffect[]; // What actually happened
  stateChanges: StateChange[]; // Changes to battle state
}

// ============================================
// Queued Ability for ordered execution
// ============================================
export interface QueuedAbility {
  context: AbilityContext;
  priority: number; // Execution order (higher = first)
  triggeredAt: number; // Turn number
  triggerType: AbilityTrigger;
}

// ============================================
// Target type for effect handlers
// ============================================
export interface Target {
  type: "card" | "player";
  id: string;
}

// ============================================
// Zod Schemas for validation
// ============================================
export const AbilityDefinitionSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(50),
  description: z.string().min(1).max(200),
  trigger: z.nativeEnum(AbilityTrigger),
  target: z.nativeEnum(AbilityTarget),
  effect: z.nativeEnum(AbilityEffect),
  value: z.number().int().min(0).max(100),
  duration: z.number().int().min(1).max(10).optional(),
  energyCost: z.number().int().min(0).max(10).optional(),
  cooldown: z.number().int().min(0).max(10).optional(),
  stackBehavior: z.nativeEnum(StackBehavior).optional(),
  priority: z.number().int().optional(),
  summonCardId: z.string().uuid().optional(),
});

export const ActiveEffectSchema = z.object({
  id: z.string().uuid(),
  sourceCardId: z.string().uuid(),
  sourceAbilityId: z.string().uuid(),
  effect: z.nativeEnum(AbilityEffect),
  value: z.number().int(),
  remainingDuration: z.number().int().min(0),
  appliedAt: z.number().int().min(1),
  stackBehavior: z.nativeEnum(StackBehavior),
});

// ============================================
// Helper Functions
// ============================================

/**
 * Check if ability requires target selection
 */
export function requiresTargetSelection(target: AbilityTarget): boolean {
  return (
    target === AbilityTarget.SINGLE_ALLY ||
    target === AbilityTarget.SINGLE_ENEMY
  );
}

/**
 * Check if effect is a buff/debuff
 */
export function isBuffOrDebuff(effect: AbilityEffect): boolean {
  return [
    AbilityEffect.BUFF_ATTACK,
    AbilityEffect.BUFF_DEFENSE,
    AbilityEffect.DEBUFF_ATTACK,
    AbilityEffect.DEBUFF_DEFENSE,
  ].includes(effect);
}

/**
 * Validate ability definition
 */
export function validateAbilityDefinition(
  ability: unknown
): AbilityDefinition | null {
  const result = AbilityDefinitionSchema.safeParse(ability);
  return result.success ? result.data : null;
}

/**
 * Validate active effect
 */
export function validateActiveEffect(effect: unknown): ActiveEffect | null {
  const result = ActiveEffectSchema.safeParse(effect);
  return result.success ? result.data : null;
}

// ============================================
// Extended Card for Battle (Runtime State)
// ============================================
export interface BattleCard extends Card {
  currentHealth: number; // Current health (may differ from base)
  currentAttack: number; // Current attack (with buffs/debuffs)
  currentDefense: number; // Current defense (with buffs/debuffs)
  activeEffects: ActiveEffect[]; // Active buffs/debuffs
  maxHealth: number; // Original max health for healing cap
  hasAttacked: boolean; // Whether card attacked this turn
  canAttack: boolean; // Whether card can attack (summoning sickness)
}

// ============================================
// WebSocket Message Types for Abilities
// ============================================

export interface AbilityExecutedMessage {
  type: "ability_executed";
  battleId: string;
  result: AbilityResult;
  sourceCardId: string;
  abilityId: string;
}

export interface AbilityTargetRequest {
  type: "ability_target_request";
  battleId: string;
  cardId: string;
  abilityId: string;
  validTargets: string[]; // Card IDs that can be targeted
}

export interface BuffUpdateMessage {
  type: "buff_update";
  battleId: string;
  cardId: string;
  activeEffects: ActiveEffect[];
}

export interface CooldownUpdateMessage {
  type: "cooldown_update";
  battleId: string;
  cardId: string;
  abilityId: string;
  remainingTurns: number;
}

// Import Card type for BattleCard
import { Card } from "./cards";
