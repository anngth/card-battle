/**
 * AbilityTooltip Component
 * Shows detailed ability information on hover
 *
 * **Validates: Requirements 7.3**
 */

import {
  AbilityDefinition,
  AbilityTrigger,
  AbilityEffect,
  AbilityTarget,
} from "@tk/shared";

interface AbilityTooltipProps {
  ability: AbilityDefinition;
  children: React.ReactNode;
}

const triggerDescriptions: Record<AbilityTrigger, string> = {
  [AbilityTrigger.ON_PLAY]: "Activates when this card is played from hand",
  [AbilityTrigger.ON_ATTACK]: "Activates when this card attacks",
  [AbilityTrigger.ON_DEATH]: "Activates when this card dies",
  [AbilityTrigger.ON_TURN_START]: "Activates at the start of your turn",
  [AbilityTrigger.ON_TURN_END]: "Activates at the end of your turn",
  [AbilityTrigger.PASSIVE]: "Always active while on the board",
};

const targetDescriptions: Record<AbilityTarget, string> = {
  [AbilityTarget.SELF]: "Targets this card",
  [AbilityTarget.SINGLE_ALLY]: "Target one friendly unit",
  [AbilityTarget.SINGLE_ENEMY]: "Target one enemy unit",
  [AbilityTarget.ALL_ALLIES]: "Affects all friendly units",
  [AbilityTarget.ALL_ENEMIES]: "Affects all enemy units",
  [AbilityTarget.ALL_UNITS]: "Affects all units on the board",
  [AbilityTarget.PLAYER]: "Targets you",
  [AbilityTarget.ENEMY_PLAYER]: "Targets the enemy player",
};

const effectDescriptions: Record<AbilityEffect, string> = {
  [AbilityEffect.DAMAGE]: "Deals damage",
  [AbilityEffect.HEAL]: "Restores health",
  [AbilityEffect.BUFF_ATTACK]: "Increases attack",
  [AbilityEffect.BUFF_DEFENSE]: "Increases defense",
  [AbilityEffect.DEBUFF_ATTACK]: "Decreases attack",
  [AbilityEffect.DEBUFF_DEFENSE]: "Decreases defense",
  [AbilityEffect.DRAW_CARD]: "Draws cards",
  [AbilityEffect.DESTROY]: "Instantly destroys",
  [AbilityEffect.SUMMON]: "Summons a unit",
};

export default function AbilityTooltip({
  ability,
  children,
}: AbilityTooltipProps) {
  return (
    <div className="group relative inline-block">
      {children}

      {/* Tooltip */}
      <div
        className="
        absolute z-50 invisible group-hover:visible opacity-0 group-hover:opacity-100
        transition-all duration-200 bottom-full left-1/2 -translate-x-1/2 mb-2
        w-64 p-3 rounded-lg bg-gray-900 border border-purple-500 shadow-xl
      "
      >
        {/* Arrow */}
        <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-purple-500" />

        {/* Header */}
        <h4 className="font-bold text-white mb-2">{ability.name}</h4>

        {/* Description */}
        <p className="text-sm text-gray-300 mb-3">{ability.description}</p>

        {/* Details */}
        <div className="space-y-1 text-xs">
          <div className="flex justify-between">
            <span className="text-gray-400">Trigger:</span>
            <span className="text-purple-300">
              {triggerDescriptions[ability.trigger]}
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-gray-400">Target:</span>
            <span className="text-blue-300">
              {targetDescriptions[ability.target]}
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-gray-400">Effect:</span>
            <span className="text-green-300">
              {effectDescriptions[ability.effect]}
            </span>
          </div>

          <div className="flex justify-between">
            <span className="text-gray-400">Value:</span>
            <span className="text-yellow-300">{ability.value}</span>
          </div>

          {ability.duration && (
            <div className="flex justify-between">
              <span className="text-gray-400">Duration:</span>
              <span className="text-orange-300">{ability.duration} turns</span>
            </div>
          )}

          {ability.energyCost !== undefined && ability.energyCost > 0 && (
            <div className="flex justify-between">
              <span className="text-gray-400">Energy Cost:</span>
              <span className="text-yellow-400">{ability.energyCost} ⚡</span>
            </div>
          )}

          {ability.cooldown !== undefined && ability.cooldown > 0 && (
            <div className="flex justify-between">
              <span className="text-gray-400">Cooldown:</span>
              <span className="text-cyan-300">{ability.cooldown} turns</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
