/**
 * BuffIndicator Component
 * Displays active buff/debuff icons on cards
 *
 * **Validates: Requirements 7.4**
 */

import { ActiveEffect, AbilityEffect } from "@tk/shared";

interface BuffIndicatorProps {
  effects: ActiveEffect[];
  compact?: boolean;
}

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
  [AbilityEffect.DAMAGE]: "bg-red-500/80",
  [AbilityEffect.HEAL]: "bg-green-500/80",
  [AbilityEffect.BUFF_ATTACK]: "bg-orange-500/80",
  [AbilityEffect.BUFF_DEFENSE]: "bg-blue-500/80",
  [AbilityEffect.DEBUFF_ATTACK]: "bg-purple-500/80",
  [AbilityEffect.DEBUFF_DEFENSE]: "bg-pink-500/80",
  [AbilityEffect.DRAW_CARD]: "bg-cyan-500/80",
  [AbilityEffect.DESTROY]: "bg-gray-500/80",
  [AbilityEffect.SUMMON]: "bg-yellow-500/80",
};

const isBuff = (effect: AbilityEffect): boolean => {
  return [
    AbilityEffect.BUFF_ATTACK,
    AbilityEffect.BUFF_DEFENSE,
    AbilityEffect.HEAL,
  ].includes(effect);
};

const isDebuff = (effect: AbilityEffect): boolean => {
  return [
    AbilityEffect.DEBUFF_ATTACK,
    AbilityEffect.DEBUFF_DEFENSE,
    AbilityEffect.DAMAGE,
  ].includes(effect);
};

interface SingleBuffProps {
  effect: ActiveEffect;
  compact?: boolean;
}

function SingleBuff({ effect, compact }: SingleBuffProps) {
  const icon = effectIcons[effect.effect];
  const bgColor = effectColors[effect.effect];
  const borderColor = isBuff(effect.effect)
    ? "border-green-400"
    : isDebuff(effect.effect)
      ? "border-red-400"
      : "border-gray-400";

  if (compact) {
    return (
      <div
        className={`
          w-5 h-5 rounded-full flex items-center justify-center
          ${bgColor} border ${borderColor}
        `}
        title={`${effect.effect}: +${effect.value} (${effect.remainingDuration} turns)`}
      >
        <span className="text-xs">{icon}</span>
      </div>
    );
  }

  return (
    <div
      className={`
        relative rounded-lg px-2 py-1 flex items-center gap-1
        ${bgColor} border ${borderColor}
      `}
    >
      <span className="text-sm">{icon}</span>
      <span className="text-xs font-bold text-white">
        {isBuff(effect.effect) ? "+" : "-"}
        {effect.value}
      </span>
      <span className="text-xs text-white/70">{effect.remainingDuration}t</span>
    </div>
  );
}

export default function BuffIndicator({
  effects,
  compact,
}: BuffIndicatorProps) {
  // Filter to only show buff/debuff effects
  const buffDebuffEffects = effects.filter(
    (e) =>
      e.effect === AbilityEffect.BUFF_ATTACK ||
      e.effect === AbilityEffect.BUFF_DEFENSE ||
      e.effect === AbilityEffect.DEBUFF_ATTACK ||
      e.effect === AbilityEffect.DEBUFF_DEFENSE
  );

  if (buffDebuffEffects.length === 0) {
    return null;
  }

  return (
    <div className={`flex ${compact ? "gap-0.5" : "gap-1"} flex-wrap`}>
      {buffDebuffEffects.map((effect) => (
        <SingleBuff key={effect.id} effect={effect} compact={compact} />
      ))}
    </div>
  );
}
