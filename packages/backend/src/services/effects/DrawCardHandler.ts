/**
 * Draw Card Effect Handler
 * Handles DRAW_CARD ability effects
 *
 * **Validates: Requirements 5.1, 5.2**
 */

import { AbilityContext, AbilityEffect, Target, GAME_CONFIG } from "@tk/shared";
import type { BattlePlayer, BattleState, Card } from "@tk/shared";
import { EffectHandler, EffectHandlerResult, findPlayer } from "./types";

export class DrawCardHandler implements EffectHandler {
  apply(
    battle: BattleState,
    context: AbilityContext,
    target: Target
  ): EffectHandlerResult {
    const effects: EffectHandlerResult["effects"] = [];
    const stateChanges: EffectHandlerResult["stateChanges"] = [];

    // Draw card only affects players
    const playerId =
      target.type === "player" ? target.id : context.sourcePlayerId;
    const player = findPlayer(battle, playerId);

    if (!player) {
      return { effects, stateChanges };
    }

    const cardsToDraw = context.ability.value;
    const deck = (player as BattlePlayer & { deck?: Card[] }).deck;
    let cardsDrawn = 0;
    let cardsDiscarded = 0;

    for (let i = 0; i < cardsToDraw; i++) {
      const drawnCard = deck?.shift();
      if (!drawnCard) break;

      // Check hand size
      if (player.hand.length >= GAME_CONFIG.MAX_HAND_SIZE) {
        // Discard to graveyard
        player.graveyard.push(drawnCard);
        cardsDiscarded++;
      } else {
        // Add to hand
        player.hand.push(drawnCard);
        cardsDrawn++;
      }
    }

    if (cardsDrawn > 0 || cardsDiscarded > 0) {
      effects.push({
        targetId: playerId,
        targetType: "player",
        effect: AbilityEffect.DRAW_CARD,
        value: cardsToDraw,
        actualValue: cardsDrawn,
      });

      stateChanges.push({
        type: "draw",
        targetId: playerId,
        oldValue: player.hand.length - cardsDrawn,
        newValue: player.hand.length,
      });
    }

    return { effects, stateChanges };
  }
}
