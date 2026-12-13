import { cardName, deckText, factionText, localizedError, type Translator } from "../i18n/gameText";
import { useTranslation } from "../i18n/locale";
import type { MessageKey } from "../i18n/messages";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useBeforeUnload, useBlocker, useSearchParams, type BlockerFunction } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Faction, GAME_CONFIG, PRACTICE_RULES, type Deck } from "@tk/shared";
import { apiClient, getCollection, getDecks } from "../api/client";
import { useAuthStore } from "../store/auth";
import CardArt from "../components/CardArt";
import CardFilters, { emptyFilter, matchesCard } from "../components/game/CardFilters";
import { FactionMark } from "../components/game/GameCard";
import GameDialog from "../components/game/GameDialog";

type Draft = Pick<Deck, "name" | "faction" | "cards"> & { id: string | null };
type Confirmation = { title: MessageKey; message: MessageKey; actionLabel: MessageKey; action: () => void };

const copyOf = (deck: Draft, t: Translator): Draft => ({ ...deck, id: null, name: t("deckCopyName", { name: deck.name.slice(0, 45) }).slice(0, 50) });
const deckEndpoint = "/api/v1/decks";

export default function DeckBuilder() {
  const { t, locale } = useTranslation();
  const client = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const [params] = useSearchParams();
  const decksKey = ["decks", user?.id];
  const [draft, setDraft] = useState<Draft | null>(null);
  const [original, setOriginal] = useState<Draft | null>(null);
  const [filter, setFilter] = useState(emptyFilter);
  const [tab, setTab] = useState<"available" | "current">("available");
  const [notice, setNotice] = useState<MessageKey>();
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const loadedCopy = useRef<string | null>(null);

  const decks = useQuery({ queryKey: decksKey, queryFn: getDecks });
  const collection = useQuery({ queryKey: ["collection", user?.id], queryFn: () => getCollection(user!.id), enabled: !!user });
  const dirty = draft !== original && Boolean(draft && (draft.name !== original?.name ||
    draft.faction !== original?.faction || draft.cards.join(",") !== original?.cards.join(",")));
  const hasChanges = useRef(dirty);
  hasChanges.current = dirty;
  const shouldBlock = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) => hasChanges.current &&
      (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search),
    [],
  );
  const blocker = useBlocker(shouldBlock);
  useBeforeUnload((event) => { if (dirty) { event.preventDefault(); event.returnValue = ""; } });

  useEffect(() => {
    const selectedId = params.get("copy");
    if (!selectedId || selectedId === loadedCopy.current || !decks.data) return;
    const source = decks.data.find(({ id }) => id === selectedId);
    loadedCopy.current = selectedId;
    if (source) {
      setDraft(copyOf(source, t));
      setOriginal(null);
      setTab("current");
    } else {
      setNotice("copySourceMissing");
    }
  }, [params, decks.data, t]);

  const save = useMutation({
    mutationFn: async ({ id, name, faction, cards }: Draft) => {
      const payload = { name: name.trim(), faction, cards };
      const response = id ? await apiClient.put<{ deck: Deck }>(`${deckEndpoint}/${id}`, payload)
        : await apiClient.post<{ deck: Deck }>(deckEndpoint, payload);
      return response.data.deck;
    },
    onSuccess: (deck) => {
      client.setQueryData<Deck[]>(decksKey, (previous) =>
        [deck, ...(previous ?? []).filter(({ id }) => id !== deck.id)]);
      setDraft(deck);
      setOriginal(deck);
      setNotice("deckSaved");
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete(`${deckEndpoint}/${id}`),
    onSuccess: (_response, deleted) => {
      client.setQueryData<Deck[]>(decksKey, (previous) => previous?.filter(({ id }) => id !== deleted));
      setDraft(null);
      setOriginal(null);
      setNotice("deckDeleted");
    },
  });

  function confirmDiscard(action: () => void) {
    if (dirty) {
      setConfirmation({ title: "discardChangesQuestion", message: "deckNotSaved",
        actionLabel: "discardChanges", action });
    } else action();
  }

  function openDraft(next: Draft, saved: Draft | null = next) {
    save.reset();
    remove.reset();
    setDraft(next);
    setOriginal(saved);
    setFilter(emptyFilter);
    setTab("available");
    setNotice(undefined);
  }

  const allCards = collection.data ?? [];
  const byId = new Map(allCards.map((card) => [card.id, card]));
  const cards = draft?.cards ?? [];
  const counts = new Map<string, number>();
  for (const id of cards) counts.set(id, (counts.get(id) ?? 0) + 1);
  const owned = allCards.filter((card) => card.faction === draft?.faction || card.faction === Faction.NEUTRAL);
  const options = owned.filter((card) => matchesCard(card, filter));
  const costs = [...new Set(owned.map(({ energyCost }) => energyCost))].sort((a, b) => a - b);
  const curve = Array<number>(9).fill(0);
  for (const id of cards) {
    const card = byId.get(id);
    if (card) curve[Math.min(8, card.energyCost)]++;
  }
  const high = Math.max(1, ...curve);
  const invalidCards = [...counts].some(([id, count]) => {
    const card = byId.get(id);
    return !card || (card.faction !== draft?.faction && card.faction !== Faction.NEUTRAL) ||
      count > Math.min(GAME_CONFIG.MAX_CARD_COPIES, card.quantity);
  });
  const pending = save.isPending || remove.isPending;
  const validation = !draft?.name.trim() ? t("deckNameRequired") :
    cards.length < GAME_CONFIG.MIN_DECK_SIZE ? t("deckMoreRequired", { count: GAME_CONFIG.MIN_DECK_SIZE - cards.length }) :
    cards.length > GAME_CONFIG.MAX_DECK_SIZE ? t("deckTooLarge") :
    invalidCards ? t("deckCardsInvalid") : "";
  const error = save.error ?? remove.error ?? decks.error ?? collection.error;

  function changeCards(next: string[]) {
    if (draft && !pending) {
      setDraft({ ...draft, cards: next });
      setNotice(undefined);
    }
  }

  return (
    <>
      <header className="page-heading"><h1>{t("deckBuilder")}</h1><p>{t("deckLead")}</p></header>
      <div className="deck-workspace">
        <aside className="deck-sidebar game-panel">
          <div className="deck-sidebar-heading">
            <h2>{t("myDecks")}</h2>
            <button type="button" className="game-button" disabled={pending} onClick={() => confirmDiscard(() => {
              const next = { id: null, name: t("newDeck"), faction: user?.faction === Faction.NEUTRAL
                ? Faction.SHU : user?.faction ?? Faction.WEI, cards: [] };
              openDraft(next);
            })}>{t("newDeckButton")}</button>
          </div>
          {decks.isLoading && <p role="status">{t("loadingDecks")}</p>}
          <div className="deck-list">
            {decks.data?.map((deck) => (
              <button type="button" className="deck-list-item" key={deck.id} aria-pressed={draft?.id === deck.id} disabled={pending}
                onClick={() => {
                  if (draft?.id !== deck.id) confirmDiscard(() => openDraft(deck));
                }}>
                <FactionMark faction={deck.faction} />
                <span><strong>{deckText(deck.name, deck.faction, locale, t)}</strong><span>{factionText(deck.faction, t)} · {t("cardsCount", { count: deck.cards.length })}</span></span>
              </button>
            ))}
          </div>
        </aside>

        {draft ? (
          <section className="deck-editor game-panel" aria-label={t("editDeck")}>
            <div className="deck-editor-heading">
              <label>{t("deckName")}<input value={draft.name} maxLength={50} disabled={pending}
                onChange={(event) => { setDraft({ ...draft, name: event.target.value }); setNotice(undefined); }} /></label>
              <label>{t("faction")}<select value={draft.faction} disabled={!!draft.id || pending}
                onChange={(event) => {
                  setDraft({ ...draft, faction: event.target.value as Faction });
                  setFilter(emptyFilter);
                  setNotice(undefined);
                }}>
                {[Faction.WEI, Faction.SHU, Faction.WU].map((faction) => <option key={faction} value={faction}>{factionText(faction, t)}</option>)}
              </select></label>
            </div>
            <p className="deck-summary">
              <strong>{t("cardsCount", { count: cards.length })}</strong>
              <span>{t("practiceSize")}</span>
              <span>{t("onlineSize")}</span>
            </p>
            <div className="deck-tabs" role="group" aria-label={t("deckSections")}>
              <button type="button" className="game-button" aria-pressed={tab === "available"} onClick={() => setTab("available")}>{t("availableCards")}</button>
              <button type="button" className="game-button" aria-pressed={tab === "current"} onClick={() => setTab("current")}>{t("deckCountTitle", { count: cards.length })}</button>
            </div>
            <div className="deck-editor-columns">
              <section data-mobile-hidden={tab !== "available"} aria-label={t("availableCards")}>
                <h2>{t("availableCards")}</h2>
                <CardFilters value={filter} onChange={setFilter} factions={[draft.faction, Faction.NEUTRAL]} costs={costs} />
                {collection.isLoading && <p role="status">{t("loadingCards")}</p>}
                {!collection.isLoading && !options.length && <p className="deck-message">{t("noCards")}</p>}
                <div className="deck-card-list">
                  {options.map((card) => {
                    const count = counts.get(card.id) ?? 0;
                    const max = Math.min(GAME_CONFIG.MAX_CARD_COPIES, card.quantity);
                    return (
                      <div className="deck-card-row" key={card.id}>
                        <CardArt card={card} className="deck-thumb" />
                        <div><strong>{cardName(card, locale)}</strong><span>{t("energyAndOwned", { energy: card.energyCost, count: card.quantity })}</span></div>
                        <button type="button" className="game-button" disabled={pending || count >= max || cards.length >= GAME_CONFIG.MAX_DECK_SIZE}
                          onClick={() => changeCards([...cards, card.id])}>{t("addCopy", { count, limit: max })}</button>
                      </div>
                    );
                  })}
                </div>
              </section>
              <section data-mobile-hidden={tab !== "current"} aria-label={t("currentDeck")}>
                <h2>{t("currentDeck")}</h2>
                <p className="deck-message">{t("energyCurve")}</p>
                <ul className="deck-curve" aria-label={t("cardsByEnergy")}>
                  {curve.map((count, cost) => <li key={cost} aria-label={t("curveItem", { cost: cost === 8 ? "8+" : cost, count })}>
                    <span>{count}</span><span className="cost-bar"><span style={{ height: `${100 * count / high}%` }} /></span>
                    <span>{cost === 8 ? "8+" : cost}</span>
                  </li>)}
                </ul>
                {!cards.length && <p className="deck-message">{t("addCards")}</p>}
                <div className="deck-card-list">
                  {[...counts].map(([id, count]) => {
                    const card = byId.get(id);
                    return (
                      <div className="deck-card-row" key={id}>
                        {card && <CardArt card={card} className="deck-thumb" />}
                        <div><strong>{card ? cardName(card, locale) : t("unavailableCard")}</strong><span>{t(count === 1 ? "oneCopy" : "manyCopies", { count })}</span></div>
                        <button type="button" className="game-button game-button--quiet" disabled={pending}
                          aria-label={t("removeCopy", { name: card ? cardName(card, locale) : t("unavailableCard") })}
                          onClick={() => changeCards(cards.filter((_, index) => index !== cards.lastIndexOf(id)))}>{t("removeCard")}</button>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
            <footer className="deck-editor-controls">
              {error && <p className="game-alert" role="alert">{localizedError(error, t, locale)}</p>}
              <p className="deck-message" role="status">{validation || t(notice ?? (dirty ? "unsavedDeck" : "deckSaved"))}</p>
              <div className="button-group">
                <button type="button" className="game-button game-button--primary" disabled={pending || !!validation}
                  onClick={() => save.mutate(draft)}>{t(save.isPending ? "savingDeck" : "saveDeck")}</button>
                {draft.id && !dirty && cards.length === PRACTICE_RULES.deckSize && !invalidCards &&
                  <Link className="game-button" to={`/practice?deck=${draft.id}`}>{t("tryDeck")}</Link>}
                {draft.id && <button type="button" className="game-button game-button--quiet" disabled={pending} onClick={() => {
                  openDraft(copyOf(draft, t), null);
                  setTab("current");
                }}>{t("copyDeck")}</button>}
                {draft.id && <button type="button" className="game-button game-button--quiet" disabled={pending} onClick={() => {
                  const id = draft.id!;
                  setConfirmation({ title: "deleteDeckQuestion", message: "keepOwnedCards",
                    actionLabel: "deleteDeck", action: () => remove.mutate(id) });
                }}>{t("deleteDeckButton")}</button>}
              </div>
            </footer>
          </section>
        ) : <p className="game-panel empty-state" role="status">{error ? localizedError(error, t, locale) : t(notice ?? "chooseOrCreateDeck")}</p>}
      </div>

      {confirmation && (
        <GameDialog title={t(confirmation.title)} onClose={() => setConfirmation(null)}>
          <p>{t(confirmation.message)}</p>
          <button type="button" className="game-button game-button--danger" onClick={() => {
            confirmation.action();
            setConfirmation(null);
          }}>{t(confirmation.actionLabel)}</button>
        </GameDialog>
      )}
      {blocker.state === "blocked" && (
        <GameDialog title={t("leaveWithoutSaving")} onClose={() => blocker.reset()}>
          <p>{t("deckNotSaved")}</p>
          <div className="button-group">
            <button type="button" className="game-button" onClick={() => blocker.reset()}>{t("continue")}</button>
            <button type="button" className="game-button game-button--danger" onClick={() => blocker.proceed()}>{t("discardAndLeave")}</button>
          </div>
        </GameDialog>
      )}
    </>
  );
}
