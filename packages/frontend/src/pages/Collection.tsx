import { abilityName, cardLine, cardName, factionText, localizedError, typeText } from "../i18n/gameText";
import { useTranslation } from "../i18n/locale";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getCollection, type CollectionCard } from "../api/client";
import { useAuthStore } from "../store/auth";
import CardArt from "../components/CardArt";
import CardFilters, { emptyFilter, matchesCard } from "../components/game/CardFilters";
import GameCard, { CardStats, FactionMark } from "../components/game/GameCard";
import GameDialog from "../components/game/GameDialog";

export default function Collection() {
  const { t, locale } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const [filter, setFilter] = useState(emptyFilter);
  const [inspect, setInspect] = useState<CollectionCard | null>(null);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["collection", user?.id],
    queryFn: () => getCollection(user!.id),
    enabled: !!user,
  });
  const cards = data ?? [];
  const matches = cards.filter((card) => matchesCard(card, filter));
  const costs = [...new Set(cards.map(({ energyCost }) => energyCost))].sort((a, b) => a - b);

  return (
    <>
      <header className="page-heading"><h1>{t("cardCollection")}</h1><p>{t("collectionLead")}</p></header>
      <section className="collection-toolbar game-panel" aria-label={t("filters")}>
        <p className="collection-count" role="status">{isLoading ? t("loading") : t("collectionCount", { count: matches.length, total: cards.length })}</p>
        <CardFilters value={filter} onChange={setFilter} costs={costs} />
      </section>
      {error && <p className="game-alert" role="alert">{localizedError(error, t, locale)} <button type="button" className="game-button"
        onClick={() => void refetch()}>{t("retry")}</button></p>}
      {!isLoading && !error && (matches.length ? (
        <div className="collection-grid">
          {matches.map((card) => <GameCard key={card.id} card={card} variant="collection"
            state={`${factionText(card.faction, t)} · ${t("ownedCount", { count: card.quantity })}`} onChoose={() => setInspect(card)} />)}
        </div>
      ) : <p className="game-panel empty-state">{t(cards.length ? "noCards" : "emptyCollection")}</p>)}
      {inspect && (
        <GameDialog title={cardName(inspect, locale)} onClose={() => setInspect(null)}>
          <CardArt card={inspect} className="card-detail-art" />
          <p className="detail-meta"><FactionMark faction={inspect.faction} /> {factionText(inspect.faction, t)} · {typeText(inspect.type, locale)} · {t("energyCount", { count: inspect.energyCost })}</p>
          <CardStats card={inspect} />
          {inspect.abilities.map((ability) => <p key={ability.id}><strong>{abilityName(ability.name, locale)}</strong> · {cardLine(ability.description, locale)}</p>)}
          {inspect.flavorText && <p>{cardLine(inspect.flavorText, locale)}</p>}
          <div className="button-group"><Link className="game-button" to="/deck-builder">{t("openDeckBuilder")}</Link></div>
        </GameDialog>
      )}
    </>
  );
}
