import { z } from 'zod';
export var BattleType;
(function (BattleType) {
    BattleType["RANKED"] = "Ranked";
    BattleType["CASUAL"] = "Casual";
    BattleType["CAMPAIGN"] = "Campaign";
    BattleType["EVENT"] = "Event";
})(BattleType || (BattleType = {}));
export var BattleStatus;
(function (BattleStatus) {
    BattleStatus["WAITING"] = "waiting";
    BattleStatus["IN_PROGRESS"] = "in_progress";
    BattleStatus["COMPLETED"] = "completed";
    BattleStatus["ABANDONED"] = "abandoned";
})(BattleStatus || (BattleStatus = {}));
export var BattleAction;
(function (BattleAction) {
    BattleAction["PLAY_CARD"] = "play_card";
    BattleAction["ATTACK"] = "attack";
    BattleAction["USE_ABILITY"] = "use_ability";
    BattleAction["END_TURN"] = "end_turn";
    BattleAction["SURRENDER"] = "surrender";
})(BattleAction || (BattleAction = {}));
export const BattleActionSchema = z.discriminatedUnion('action', [
    z.object({
        action: z.literal(BattleAction.PLAY_CARD),
        cardId: z.string(),
        position: z.number().min(0).max(6)
    }),
    z.object({
        action: z.literal(BattleAction.ATTACK),
        attackerId: z.string(),
        targetId: z.string()
    }),
    z.object({
        action: z.literal(BattleAction.USE_ABILITY),
        cardId: z.string(),
        abilityId: z.string(),
        targetId: z.string().optional()
    }),
    z.object({
        action: z.literal(BattleAction.END_TURN)
    }),
    z.object({
        action: z.literal(BattleAction.SURRENDER)
    })
]);
