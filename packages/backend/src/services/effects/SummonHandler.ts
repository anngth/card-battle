/**
 * Summon Effect Handler
 * Handles SUMMON ability effects
 *
 * **Validates: Requirements 5.3, 5.4**
 */

import { AbilityContext, AbilityEffect, CardRarity, CardType, Faction, Target, GAME_CONFIG } from "@tk/shared";
import { BattleState, Card } from "@tk/shared";
import { EffectHandler, EffectHandlerResult, findPlayer } from "./types";
import { v4 as uuidv4 } from "uuid";

export class SummonHandler implements EffectHandler {
  apply(
    battle: BattleState,
    context: AbilityContext,
    _target: Target
  ): EffectHandlerResult {
    const effects: EffectHandlerResult["effects"] = [];
    const stateChanges: EffectHandlerResult["stateChanges"] = [];

    const player = findPlayer(battle, context.sourcePlayerId);
    if (!player) {
      return { effects, stateChanges };
    }

    // Check board space
    if (player.board.length >= GAME_CONFIG.MAX_BOARD_SIZE) {
      // Board is full, cannot summon
      return { effects, stateChanges };
    }

    // Get the card to summon from summonCardId
    const summonCardId = context.ability.summonCardId;
    if (!summonCardId) {
      return { effects, stateChanges };
    }

    // Create a new instance of the summoned card
    // In a real implementation, this would look up the card template
    const summonedCard: Card = {
      id: uuidv4(),
      name: "Summoned Unit",
      type: CardType.SOLDIER,
      faction: Faction.NEUTRAL,
      rarity: CardRarity.COMMON,
      energyCost: 0,
      attack: context.ability.value,
      defense: 1,
      health: context.ability.value,
      morale: 5,
      abilities: [],
      era: "Mid",
    };

    // Add to board
    const oldBoardSize = player.board.length;
    player.board.push(summonedCard);

    effects.push({
      targetId: summonedCard.id,
      targetType: "card",
      effect: AbilityEffect.SUMMON,
      value: 1,
      actualValue: 1,
    });

    stateChanges.push({
      type: "summon",
      targetId: summonedCard.id,
      oldValue: oldBoardSize,
      newValue: player.board.length,
    });

    return { effects, stateChanges };
  }
}
