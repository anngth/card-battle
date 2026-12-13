import { useTranslation } from "../i18n/locale";
import { deckText, factionText, localizedError } from "../i18n/gameText";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PRACTICE_RULES, type Deck, type PracticeMove, type PracticeView } from "@tk/shared";
import { apiClient, ApiError, getDecks, getPracticeMatch, practiceResource } from "../api/client";
import { useAuthStore } from "../store/auth";
import Layout from "../components/Layout";
import { FactionMark } from "../components/game/GameCard";
import PracticeArena from "../components/game/PracticeArena";

type Intent = { kind: "start"; deckId: string } | { kind: "starter" } | {
  kind: "move"; id: string; revision: number; move: PracticeMove;
};

function matchRequestId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export default function Practice() {
  const { t, locale } = useTranslation();
  const userId = useAuthStore((state) => state.user?.id);
  const client = useQueryClient();
  const [params] = useSearchParams();
  const matchKey = ["practice", userId];
  const decksKey = ["decks", userId];
  const [deckId, setDeckId] = useState(() => params.get("deck") ?? "");
  const [chooseDeck, setChooseDeck] = useState(() => params.has("deck"));
  const current = useQuery({ queryKey: matchKey, queryFn: getPracticeMatch });
  const match = current.data;
  const showPicker = !match || (chooseDeck && Boolean(match.result));
  const deckQuery = useQuery({ queryKey: decksKey, queryFn: getDecks, enabled: showPicker });
  const deckList = deckQuery.data ?? [];
  const selected = deckList.find((deck) => deck.id === deckId) ?? deckList.find((deck) => deck.cards.length === PRACTICE_RULES.deckSize);
  const canUseDeck = selected?.cards.length === PRACTICE_RULES.deckSize;
  const command = useMutation({
    mutationFn: async (intent: Intent) => {
      if (intent.kind === "starter") {
        const { data } = await apiClient.post<{ deck: Deck }>(`${practiceResource}/starter`, {});
        return { kind: "starter" as const, deck: data.deck };
      }
      const response = intent.kind === "start"
        ? await apiClient.post<{ match: PracticeView }>(`${practiceResource}/start`, { id: matchRequestId(), deckId: intent.deckId })
        : await apiClient.post<{ match: PracticeView }>(`${practiceResource}/move`, intent);
      return { kind: "match" as const, match: response.data.match };
    },
    onSuccess: (value) => {
      if (value.kind === "starter") {
        client.setQueryData<Deck[]>(decksKey, (previous) =>
          [value.deck, ...(previous ?? []).filter(({ id }) => id !== value.deck.id)]);
        setDeckId(value.deck.id);
        void client.invalidateQueries({ queryKey: decksKey });
        void client.invalidateQueries({ queryKey: ["collection", userId] });
      } else {
        client.setQueryData(matchKey, value.match);
        setChooseDeck(false);
      }
    },
    onError: async (_error, intent) => { if (intent.kind === "move") await current.refetch(); },
  });

  const error = command.error ?? current.error ?? (showPicker ? deckQuery.error : null);
  const errorMessage = error instanceof ApiError && error.status === 409
    ? t("boardChanged") : error ? localizedError(error, t, locale) : undefined;

  if (match && !showPicker) {
    return (
      <PracticeArena key={match.id} match={match} pending={command.isPending} error={errorMessage}
        onMove={(move: PracticeMove) => command.mutate({ kind: "move", id: match.id, revision: match.revision, move })}
        onReplay={() => command.mutate({ kind: "start", deckId: match.deckId })}
        onDeck={() => { command.reset(); setDeckId(match.deckId); setChooseDeck(true); }} />
    );
  }

  return (
    <Layout>
      <div className="practice-lobby game-panel">
        <header className="page-heading">
          <h1>{t("oldPractice")}</h1>
          <p>{t("practiceLead")}</p>
        </header>
        {current.isLoading || deckQuery.isLoading ? <p role="status">{t("practiceLoading")}</p> : (
          <>
            <fieldset className="deck-picker">
              <legend>{t("practiceDeck")}</legend>
              {!deckList.length && <p>{t("noPracticeDecks")}</p>}
              {deckList.map((deck) => (
                <label key={deck.id} className="deck-option" data-selected={selected?.id === deck.id}>
                  <input type="radio" name="practice-deck" value={deck.id} checked={selected?.id === deck.id}
                    onChange={() => { command.reset(); setDeckId(deck.id); }} />
                  <FactionMark faction={deck.faction} />
                  <span><strong>{deckText(deck.name, deck.faction, locale, t)}</strong><span>{factionText(deck.faction, t)} · {t("cardsCount", { count: deck.cards.length })}</span></span>
                  {deck.cards.length !== PRACTICE_RULES.deckSize && <span className="deck-restriction">{t("requires20")}</span>}
                </label>
              ))}
            </fieldset>
            {selected && !canUseDeck && (
              <p className="game-alert">{t("practiceNeeds20")} <Link to={`/deck-builder?copy=${selected.id}`}>{t("copyEditDeck")}</Link></p>
            )}
            <div className="button-group">
              <button type="button" className="game-button game-button--primary" disabled={!canUseDeck || command.isPending}
                onClick={() => { if (selected) command.mutate({ kind: "start", deckId: selected.id }); }}>{t("startMatch")}</button>
              <button type="button" className="game-button" disabled={command.isPending}
                onClick={() => command.mutate({ kind: "starter" })}>{t("useStarter")}</button>
              {match?.result && chooseDeck && <button type="button" className="game-button game-button--quiet"
                onClick={() => setChooseDeck(false)}>{t("backResults")}</button>}
            </div>
          </>
        )}
        {errorMessage && <p className="game-alert" role="alert">{errorMessage}</p>}
      </div>
    </Layout>
  );
}
