/**
 * AbilityEffectAnimation Component
 * Displays visual effects when abilities are executed
 *
 * **Validates: Requirements 7.2**
 */

import { useEffect, useState } from "react";
import { AbilityEffect, AppliedEffect } from "@tk/shared";

interface AbilityEffectAnimationProps {
  effect: AppliedEffect | null;
  onComplete?: () => void;
}

const effectStyles: Record<
  AbilityEffect,
  { color: string; icon: string; animation: string }
> = {
  [AbilityEffect.DAMAGE]: {
    color: "text-red-500",
    icon: "💥",
    animation: "animate-bounce",
  },
  [AbilityEffect.HEAL]: {
    color: "text-green-500",
    icon: "💚",
    animation: "animate-pulse",
  },
  [AbilityEffect.BUFF_ATTACK]: {
    color: "text-orange-500",
    icon: "⬆️",
    animation: "animate-bounce",
  },
  [AbilityEffect.BUFF_DEFENSE]: {
    color: "text-blue-500",
    icon: "🛡️",
    animation: "animate-pulse",
  },
  [AbilityEffect.DEBUFF_ATTACK]: {
    color: "text-purple-500",
    icon: "⬇️",
    animation: "animate-bounce",
  },
  [AbilityEffect.DEBUFF_DEFENSE]: {
    color: "text-pink-500",
    icon: "🔻",
    animation: "animate-bounce",
  },
  [AbilityEffect.DRAW_CARD]: {
    color: "text-cyan-500",
    icon: "🃏",
    animation: "animate-spin",
  },
  [AbilityEffect.DESTROY]: {
    color: "text-gray-500",
    icon: "☠️",
    animation: "animate-ping",
  },
  [AbilityEffect.SUMMON]: {
    color: "text-yellow-500",
    icon: "👤",
    animation: "animate-bounce",
  },
};

export default function AbilityEffectAnimation({
  effect,
  onComplete,
}: AbilityEffectAnimationProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (effect) {
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
        onComplete?.();
      }, 1500);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [effect, onComplete]);

  if (!effect || !visible) {
    return null;
  }

  const style = effectStyles[effect.effect];

  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
      {/* Background flash */}
      <div
        className={`
          absolute inset-0 opacity-30 animate-pulse
          ${effect.effect === AbilityEffect.DAMAGE ? "bg-red-500" : ""}
          ${effect.effect === AbilityEffect.HEAL ? "bg-green-500" : ""}
          ${effect.effect === AbilityEffect.BUFF_ATTACK ? "bg-orange-500" : ""}
          ${effect.effect === AbilityEffect.BUFF_DEFENSE ? "bg-blue-500" : ""}
          ${effect.effect === AbilityEffect.DEBUFF_ATTACK ? "bg-purple-500" : ""}
          ${effect.effect === AbilityEffect.DEBUFF_DEFENSE ? "bg-pink-500" : ""}
        `}
      />

      {/* Icon */}
      <div className={`text-6xl ${style.animation}`}>{style.icon}</div>

      {/* Value */}
      <div
        className={`
          absolute text-3xl font-bold ${style.color}
          animate-float-up
        `}
        style={{
          animation: "floatUp 1.5s ease-out forwards",
        }}
      >
        {effect.effect === AbilityEffect.DAMAGE
          ? `-${effect.actualValue}`
          : null}
        {effect.effect === AbilityEffect.HEAL ? `+${effect.actualValue}` : null}
        {effect.effect === AbilityEffect.BUFF_ATTACK ||
        effect.effect === AbilityEffect.BUFF_DEFENSE
          ? `+${effect.actualValue}`
          : null}
        {effect.effect === AbilityEffect.DEBUFF_ATTACK ||
        effect.effect === AbilityEffect.DEBUFF_DEFENSE
          ? `-${effect.actualValue}`
          : null}
      </div>
    </div>
  );
}

// Add this to your global CSS or tailwind config
// @keyframes floatUp {
//   0% { transform: translateY(0); opacity: 1; }
//   100% { transform: translateY(-50px); opacity: 0; }
// }
