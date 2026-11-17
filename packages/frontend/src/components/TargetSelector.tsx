/**
 * TargetSelector Component
 * Handles target selection for single-target abilities
 *
 * **Validates: Requirements 2.5, 7.2**
 */

import { Card as CardType } from "@tk/shared";

interface TargetSelectorProps {
  validTargets: CardType[];
  onSelect: (targetId: string) => void;
  onCancel: () => void;
  abilityName: string;
}

export default function TargetSelector({
  validTargets,
  onSelect,
  onCancel,
  abilityName,
}: TargetSelectorProps) {
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
      <div className="bg-gray-900 rounded-xl p-6 max-w-2xl w-full mx-4 border border-purple-500">
        {/* Header */}
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold text-white">
            Select Target for {abilityName}
          </h3>
          <button
            onClick={onCancel}
            className="text-gray-400 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Instructions */}
        <p className="text-gray-400 mb-4">
          Click on a valid target to use this ability
        </p>

        {/* Target Grid */}
        {validTargets.length > 0 ? (
          <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
            {validTargets.map((card) => (
              <div
                key={card.id}
                onClick={() => onSelect(card.id)}
                className="
                  relative rounded-lg border-2 border-purple-500 p-3
                  bg-purple-900/30 cursor-pointer transition-all
                  hover:bg-purple-900/50 hover:scale-105 hover:border-yellow-400
                "
              >
                {/* Card Name */}
                <h4 className="font-semibold text-white text-sm truncate mb-1">
                  {card.name}
                </h4>

                {/* Stats */}
                <div className="flex gap-2 text-xs">
                  <span className="text-red-400">⚔️ {card.attack}</span>
                  <span className="text-yellow-400">🛡️ {card.defense}</span>
                  <span className="text-green-400">❤️ {card.health}</span>
                </div>

                {/* Highlight ring */}
                <div className="absolute inset-0 rounded-lg ring-2 ring-transparent hover:ring-yellow-400 transition-all" />
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            No valid targets available
          </div>
        )}

        {/* Cancel Button */}
        <div className="mt-6 flex justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
