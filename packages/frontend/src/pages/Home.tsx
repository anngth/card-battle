import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CardType, Faction } from "@tk/shared";
import { getPracticeMatch } from "../api/client";
import CardArt from "../components/CardArt";
import { deckText } from "../i18n/gameText";
import { useTranslation } from "../i18n/locale";
import { useAuthStore } from "../store/auth";

const generals = [
  { name: "Cao Cao", faction: Faction.WEI, type: CardType.GENERAL },
  { name: "Liu Bei", faction: Faction.SHU, type: CardType.GENERAL },
  { name: "Sun Ce", faction: Faction.WU, type: CardType.GENERAL },
];

const sections = [
  { path: "/deck-builder", name: "deckBuilder", description: "deckIntro", emblem: "軍" },
  { path: "/collection", name: "collection", description: "collectionIntro", emblem: "冊" },
  { path: "/battle", name: "onlineBattle", description: "onlineIntro", emblem: "戰" },
] as const;

export default function Home() {
  const { t, locale } = useTranslation();
  const userId = useAuthStore((state) => state.user?.id);
  const { data: match } = useQuery({ queryKey: ["practice", userId], queryFn: getPracticeMatch });
  const inProgress = match && !match.result;

  return (
    <>
      <section className="home-hero">
        <div className="home-copy">
          <h1>Three Kingdoms<br /><span>Conquest</span></h1>
          <p>{t("homeIntro")}</p>
          <div className="button-group">
            <Link to="/practice" className="game-button game-button--primary home-action">{t(inProgress ? "resume" : "oldPractice")} <span aria-hidden="true">→</span></Link>
          </div>
          {inProgress && <p className="home-resume">{deckText(match.deckName, match.player.faction, locale, t)} · {t("oldRound", { round: match.round })}</p>}
        </div>
        <div className="hero-portraits" aria-hidden="true">
          {generals.map((general) => <div key={general.name} className="hero-portrait" data-faction={general.faction}>
            <CardArt card={general} />
          </div>)}
        </div>
      </section>
      <div className="home-sections">
        {sections.map(({ path, name, description, emblem }) => (
          <Link to={path} key={path} className="home-tile game-panel">
            <span className="tile-emblem" aria-hidden="true">{emblem}</span>
            <span><strong>{t(name)}</strong><span className="tile-description">{t(description)}</span></span>
            <span aria-hidden="true" className="tile-arrow">↗</span>
          </Link>
        ))}
      </div>
    </>
  );
}
