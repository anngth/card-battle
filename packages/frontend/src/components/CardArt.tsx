import { type Card, Faction } from "@tk/shared";

const sprite = new URL("../assets/card-art.svg", import.meta.url).href;

const illustratedCards = new Map(Object.entries({
  "Cao Cao": "cao-cao",
  "Liu Bei": "liu-bei",
  "Sun Ce": "sun-ce",
  "Wei Cavalry": "wei-cavalry",
  "Wei Archer": "wei-archer",
  "Wei Berserker": "wei-berserker",
  "Wei War Drummer": "wei-war-drummer",
  "Shu Spearman": "shu-spearman",
  "Shu Healer": "shu-healer",
  "Shu Strategist": "shu-strategist",
  "Shu Guardian": "shu-guardian",
  "Wu Naval Unit": "wu-naval-unit",
  "Wu Scout": "wu-scout",
  "Ambush": "ambush",
  "Wu Assassin": "wu-assassin",
  "Village Militia": "village-militia",
  "Frontier Scout": "frontier-scout",
  "River Guards": "river-guards",
  "Mountain Archers": "mountain-archers",
  "Caravan Escort": "caravan-escort",
}));

const factionBackgrounds: Record<Faction, string> = {
  [Faction.WEI]: "background-wei",
  [Faction.SHU]: "background-shu",
  [Faction.WU]: "background-wu",
  [Faction.NEUTRAL]: "background-neutral",
};

const typeArtwork = new Map(Object.entries({
  General: "general",
  Soldier: "soldier",
  Stratagem: "stratagem",
  Equipment: "equipment",
  Advisor: "advisor",
}));

interface CardArtProps {
  card: Pick<Card, "name" | "type" | "faction">;
  className?: string;
}

export default function CardArt({ card, className }: CardArtProps) {
  const subject = illustratedCards.get(card.name) ?? typeArtwork.get(card.type) ?? "soldier";
  const background = factionBackgrounds[card.faction] ?? "background-neutral";

  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 320 200" className={className}>
      <use href={`${sprite}#${background}`} width="320" height="200" />
      <use href={`${sprite}#${subject}`} width="320" height="200" />
      <use href={`${sprite}#print-border`} width="320" height="200" />
    </svg>
  );
}
