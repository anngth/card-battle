import { type Card, Faction } from "@tk/shared";

import { illustratedCards } from "../i18n/cardCatalog";

const sprite = new URL("../assets/card-art.svg", import.meta.url).href;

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
  crop?: boolean;
}

export default function CardArt({ card, className, crop }: CardArtProps) {
  const illustration = illustratedCards.get(card.name);
  if (illustration) {
    const source = new URL(`../assets/card-art-v2/${illustration}.webp`, import.meta.url).href;
    return (
      <img src={source} alt="" aria-hidden="true" className={className} data-card-art={illustration}
        width={640} height={960} decoding="async" loading="lazy" />
    );
  }

  const subject = typeArtwork.get(card.type) ?? "soldier";
  const background = factionBackgrounds[card.faction] ?? "background-neutral";

  return (
    <svg aria-hidden="true" focusable="false" viewBox={crop ? "0 0 320 200" : "94 0 132 200"} className={className}
      data-card-art={subject}
      preserveAspectRatio={crop ? "xMidYMid slice" : undefined}>
      <use href={`${sprite}#${background}`} width="320" height="200" />
      <use href={`${sprite}#${subject}`} width="320" height="200" />
      <use href={`${sprite}#print-border`} width="320" height="200" />
    </svg>
  );
}
