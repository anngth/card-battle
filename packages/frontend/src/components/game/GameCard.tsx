import { cardName } from "../../i18n/gameText";
import { useTranslation } from "../../i18n/locale";
import type { Card } from "@tk/shared";
import { CardType, Faction } from "@tk/shared";
import CardArt from "../CardArt";

type Face = Pick<Card, "id" | "name" | "type" | "faction" | "energyCost" | "attack" | "defense" | "health">;

export const factionEmblems: Record<Faction, string> = {
  [Faction.WEI]: "魏", [Faction.SHU]: "蜀", [Faction.WU]: "吳", [Faction.NEUTRAL]: "中",
};

export function FactionMark({ faction }: { faction: Faction }) {
  return <span className="faction-mark" data-faction={faction} aria-hidden="true">{factionEmblems[faction]}</span>;
}

export function CardStats({ card }: { card: Face }) {
  const { t, locale } = useTranslation();
  if (card.type === CardType.STRATAGEM) return null;
  return (
    <span className="face-stats">
      <span aria-label={t("statAttack", { count: card.attack })}><b>{card.attack}</b> {locale === "vi" ? "CÔNG" : "ATK"}</span>
      <span aria-label={t("statDefense", { count: card.defense })}><b>{card.defense}</b> {locale === "vi" ? "THỦ" : "DEF"}</span>
      <span aria-label={t("statHealth", { count: card.health })}><b>{card.health}</b> {locale === "vi" ? "MÁU" : "HP"}</span>
    </span>
  );
}

export default function GameCard({ card, variant, state, selected, targetable, marked, onChoose }: {
  card: Face;
  variant: "board" | "hand" | "collection";
  state?: string;
  selected?: boolean;
  targetable?: boolean;
  marked?: boolean;
  onChoose: () => void;
}) {
  const { t, locale } = useTranslation();
  const name = cardName(card, locale);
  const label = [targetable ? t("target") : "", name, state].filter(Boolean).join(" · ");
  return (
    <button type="button" className={`game-card game-card--${variant}`} data-card-id={card.id} data-faction={card.faction}
      data-targetable={targetable || undefined} data-marked={marked || undefined}
      aria-pressed={selected ?? marked} aria-label={label} onClick={onChoose} title={name}>
      <span className="game-card-art">
        <CardArt card={card} crop={variant === "board"} />
        {variant !== "board" && <span className="energy-medallion" aria-label={t("energyCount", { count: card.energyCost })}>{card.energyCost}</span>}
        {targetable && <span className="target-mark" aria-hidden="true">{marked ? "✓" : "◎"}</span>}
      </span>
      <span className="game-card-info">
        <span className="game-card-name">{name}</span>
        <CardStats card={card} />
        {state && <span className="game-card-state">{state}</span>}
      </span>
    </button>
  );
}
