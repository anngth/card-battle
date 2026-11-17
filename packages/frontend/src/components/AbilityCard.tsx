/**
 * AbilityCard Component
 * Displays ability information on a card
 *
 * **Validates: Requirements 7.1**
 */

import { AbilityDefinition, AbilityTrigger, AbilityEffect } from "@tk/shared";

interface AbilityCardProps {
  ability: AbilityDefinition;
  onClick?: () => void;
  disabled?: boolean;
  onCooldown?: number; // Remaining cooldown turns
}

const triggerIcons: Record<AbilityTrigger, string> = {
  [AbilityTrigger.ON_PLAY]: "🎴",
  [AbilityTrigger.ON_ATTACK]: "⚔️",
  [AbilityTrigger.ON_DEATH]: "💀",
  [AbilityTrigger.ON_TURN_START]: "🌅",
  [AbilityTrigger.ON_TURN_END]: "🌙",
  [AbilityTrigger.PASSIVE]: "✨",
};

const triggerLabels: Record<AbilityTrigger, string> = {
  [AbilityTrigger.ON_PLAY]: "On Play",
  [AbilityTrigger.ON_ATTACK]: "On Attack",
  [AbilityTrigger.ON_DEATH]: "On Death",
  [AbilityTrigger.ON_TURN_START]: "Turn Start",
  [AbilityTrigger.ON_TURN_END]: "Turn End",
  [AbilityTrigger.PASSIVE]: "Passive",
};

const effectIcons: Record<AbilityEffect, string> = {
  [AbilityEffect.DAMAGE]: "💥",
  [AbilityEffect.HEAL]: "💚",
  [AbilityEffect.BUFF_ATTACK]: "⬆️",
  [AbilityEffect.BUFF_DEFENSE]: "🛡️",
  [AbilityEffect.DEBUFF_ATTACK]: "⬇️",
  [AbilityEffect.DEBUFF_DEFENSE]: "🔻",
  [AbilityEffect.DRAW_CARD]: "🃏",
  [AbilityEffect.DESTROY]: "☠️",
  [AbilityEffect.SUMMON]: "👤",
};

const effectColors: Record<AbilityEffect, string> = {
  [AbilityEffect.DAMAGE]: "text-red-400",
  [AbilityEffect.HEAL]: "text-green-400",
  [AbilityEffect.BUFF_ATTACK]: "text-orange-400",
  [AbilityEffect.BUFF_DEFENSE]: "text-blue-400",
  [AbilityEffect.DEBUFF_ATTACK]: "text-purple-400",
  [AbilityEffect.DEBUFF_DEFENSE]: "text-pink-400",
  [AbilityEffect.DRAW_CARD]: "text-cyan-400",
  [AbilityEffect.DESTROY]: "text-gray-400",
  [AbilityEffect.SUMMON]: "text-yellow-400",
};

export default function AbilityCard({
  ability,
  onClick,
  disabled,
  onCooldown,
}: AbilityCardProps) {
  const isOnCooldown = onCooldown !== undefined && onCooldown > 0;
  const isDisabled = disabled || isOnCooldown;

  return (
    <div
      className={`
        relative rounded-lg border p-2 transition-all cursor-pointer
        ${isDisabled ? "opacity-50 cursor-not-allowed border-gray-600 bg-gray-800/50" : "border-purple-500 bg-purple-900/30 hover:bg-purple-900/50"}
      `}
      onClick={isDisabled ? undefined : onClick}
    >
      {/* Header */}
      <div className="flex justify-between items-start mb-1">
        <div className="flex items-center gap-1">
          <span className="text-lg">{effectIcons[ability.effect]}</span>
          <span className="font-semibold text-white text-sm truncate">
            {ability.name}
          </span>
        </div>
        {ability.energyCost !== undefined && ability.energyCost > 0 && (
          <div className="flex items-center gap-0.5">
            <span className="text-yellow-400 font-bold text-sm">
              {ability.energyCost}
            </span>
            <span className="text-yellow-400 text-xs">⚡</span>
          </div>
        )}
      </div>

      {/* Trigger */}
      <div className="flex items-center gap-1 mb-1">
        <span className="text-xs">{triggerIcons[ability.trigger]}</span>
        <span className="text-xs text-gray-400">
          {triggerLabels[ability.trigger]}
        </span>
      </div>

      {/* Description */}
      <p className="text-xs text-gray-300 line-clamp-2">
        {ability.description}
      </p>

      {/* Effect Value */}
      <div className={`text-xs mt-1 ${effectColors[ability.effect]}`}>
        Value: {ability.value}
        {ability.duration && ` • ${ability.duration} turns`}
      </div>

      {/* Cooldown Overlay */}
      {isOnCooldown && (
        <div className="absolute inset-0 bg-black/60 rounded-lg flex items-center justify-center">
          <div className="text-center">
            <span className="text-2xl">⏳</span>
            <p className="text-white font-bold">{onCooldown}</p>
          </div>
        </div>
      )}
    </div>
  );
}
