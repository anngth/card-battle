/**
 * Ability Serializer
 * Handles serialization and deserialization of ability states
 */

import {
  ActiveEffect,
  AbilityDefinition,
  ActiveEffectSchema,
  AbilityDefinitionSchema,
} from "../types/abilities";

// ============================================
// Serialized State Interface
// ============================================
export interface SerializedAbilityState {
  activeEffects: Record<string, ActiveEffect[]>; // cardId -> effects
  version: number;
}

// ============================================
// Ability State Serialization
// ============================================

/**
 * Serialize ability state (Map of card IDs to active effects) to JSON string
 */
export function serializeAbilityState(
  activeEffects: Map<string, ActiveEffect[]>
): string {
  const state: SerializedAbilityState = {
    activeEffects: Object.fromEntries(activeEffects),
    version: 1,
  };
  return JSON.stringify(state);
}

/**
 * Deserialize JSON string to ability state Map
 * Returns null if parsing fails or version mismatch
 */
export function deserializeAbilityState(
  json: string
): Map<string, ActiveEffect[]> | null {
  try {
    const parsed = JSON.parse(json) as SerializedAbilityState;

    if (parsed.version !== 1) {
      return null;
    }

    const result = new Map<string, ActiveEffect[]>();

    for (const [cardId, effects] of Object.entries(parsed.activeEffects)) {
      const validatedEffects: ActiveEffect[] = [];
      for (const effect of effects) {
        const validated = ActiveEffectSchema.safeParse(effect);
        if (validated.success) {
          validatedEffects.push(validated.data);
        }
      }
      if (validatedEffects.length > 0) {
        result.set(cardId, validatedEffects);
      }
    }

    return result;
  } catch {
    return null;
  }
}

// ============================================
// Ability Definition Serialization
// ============================================

/**
 * Serialize ability definition to JSON string
 */
export function serializeAbilityDefinition(ability: AbilityDefinition): string {
  return JSON.stringify(ability);
}

/**
 * Deserialize JSON string to ability definition
 * Returns null if parsing fails or validation fails
 */
export function deserializeAbilityDefinition(
  json: string
): AbilityDefinition | null {
  try {
    const parsed = JSON.parse(json);
    const result = AbilityDefinitionSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
