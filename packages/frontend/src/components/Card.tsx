import {
  Card as CardType,
  Faction,
  CardType as CardTypeEnum,
  CardRarity,
} from "@tk/shared";

interface CardProps {
  card: CardType;
  onClick?: () => void;
  selected?: boolean;
  disabled?: boolean;
}

const factionColors: Record<
  Faction,
  { border: string; bg: string; text: string }
> = {
  [Faction.WEI]: {
    border: "border-blue-500",
    bg: "bg-blue-900/50",
    text: "text-blue-300",
  },
  [Faction.SHU]: {
    border: "border-red-500",
    bg: "bg-red-900/50",
    text: "text-red-300",
  },
  [Faction.WU]: {
    border: "border-green-500",
    bg: "bg-green-900/50",
    text: "text-green-300",
  },
  [Faction.NEUTRAL]: {
    border: "border-gray-500",
    bg: "bg-gray-900/50",
    text: "text-gray-300",
  },
};

const rarityColors: Record<CardRarity, string> = {
  [CardRarity.COMMON]: "text-gray-400",
  [CardRarity.UNCOMMON]: "text-green-400",
  [CardRarity.RARE]: "text-blue-400",
  [CardRarity.EPIC]: "text-purple-400",
  [CardRarity.LEGENDARY]: "text-orange-400",
};

const typeIcons: Record<CardTypeEnum, string> = {
  [CardTypeEnum.GENERAL]: "👑",
  [CardTypeEnum.SOLDIER]: "⚔️",
  [CardTypeEnum.STRATAGEM]: "📜",
  [CardTypeEnum.EQUIPMENT]: "🛡️",
};

export default function Card({ card, onClick, selected, disabled }: CardProps) {
  const colors = factionColors[card.faction];
  const rarityColor = rarityColors[card.rarity];
  const typeIcon = typeIcons[card.type];

  // Get description from first ability or flavor text
  const description =
    card.abilities.length > 0
      ? card.abilities[0].description
      : card.flavorText || "";

  return (
    <div
      className={`
        relative rounded-lg border-2 p-3 cursor-pointer transition-all
        ${colors.border} ${colors.bg}
        ${selected ? "ring-4 ring-yellow-400 scale-105" : "hover:scale-105"}
        ${disabled ? "opacity-50 cursor-not-allowed" : ""}
      `}
      onClick={disabled ? undefined : onClick}
    >
      {/* Header */}
      <div className="flex justify-between items-start mb-2">
        <div className="flex-1">
          <h3 className="font-bold text-white text-sm truncate">{card.name}</h3>
          <p className={`text-xs ${rarityColor}`}>{card.rarity}</p>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-xl font-bold text-yellow-400">
            {card.energyCost}
          </span>
          <span className="text-xs text-yellow-400">⚡</span>
        </div>
      </div>

      {/* Image placeholder */}
      <div
        className={`w-full h-24 rounded mb-2 flex items-center justify-center ${colors.bg} border ${colors.border}`}
      >
        <span className="text-4xl opacity-50">{typeIcon}</span>
      </div>

      {/* Type */}
      <div className={`text-xs ${colors.text} mb-1`}>
        {card.type} • {card.faction}
      </div>

      {/* Description */}
      <p className="text-xs text-gray-300 mb-2 h-8 overflow-hidden line-clamp-2">
        {description}
      </p>

      {/* Stats */}
      <div className="flex gap-2 justify-center border-t border-gray-700 pt-2">
        <div className="flex items-center gap-1" title="Attack">
          <span className="text-red-400">⚔️</span>
          <span className="text-sm font-bold text-white">{card.attack}</span>
        </div>
        <div className="flex items-center gap-1" title="Defense">
          <span className="text-yellow-400">🛡️</span>
          <span className="text-sm font-bold text-white">{card.defense}</span>
        </div>
        <div className="flex items-center gap-1" title="Health">
          <span className="text-green-400">❤️</span>
          <span className="text-sm font-bold text-white">{card.health}</span>
        </div>
      </div>

      {/* Selected indicator */}
      {selected && (
        <div className="absolute -top-2 -right-2 bg-yellow-400 rounded-full w-6 h-6 flex items-center justify-center">
          <span className="text-black font-bold">✓</span>
        </div>
      )}
    </div>
  );
}
