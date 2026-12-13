import { useTranslation } from "../i18n/locale";
import { cardName, deckText, factionText, localizedError } from "../i18n/gameText";
import type { MessageKey } from "../i18n/messages";
import GameDialog from "../components/game/GameDialog";
import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import type {
  BattleView,
  BattlePlayerView,
  PlayCardAction,
  RankedPlayOption,
  AttackAction,
  EndTurnAction,
} from "@tk/shared";
import { BattleAction } from "@tk/shared";
import Card from "../components/Card";
import { getDecks } from "../api/client";
import { useAuthStore } from "../store/auth";

const battleErrors: Record<string, MessageKey> = {
  auth_timeout: "retryLogin", unauthenticated: "retryLogin", invalid_token: "retryLogin",
  invalid_deck: "invalidDeck", matchmaking_failed: "matchmakingFailed", not_your_turn: "waitForTurn",
  already_in_battle: "alreadyInBattle", result_save_pending: "resultSaving", battle_ended: "battleEnded",
  battle_not_found: "match", not_in_battle: "match", attack_unavailable: "noLegalAttack",
  not_enough_energy: "notEnoughEnergy", board_full: "boardFull", no_target: "noTarget",
  automatic_skill: "automaticSkill",
};

export default function Battle() {
  const { t, locale } = useTranslation();
  const [notice, setNotice] = useState<MessageKey>();
  const [end, setEnd] = useState<{ winnerId?: string; disconnected: boolean } | null>(null);
  const user = useAuthStore((state) => state.user);
  const [selectedDeckId, setSelectedDeckId] = useState<string>("");
  const [isSearching, setIsSearching] = useState(false);
  const [battleState, setBattleState] = useState<BattleView | null>(null);
  const [selectedAttackerId, setSelectedAttackerId] = useState<string | null>(null);
  const [selectedPlayCardId, setSelectedPlayCardId] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const { data: decks, error: decksError } = useQuery({
    queryKey: ["decks", user?.id],
    queryFn: getDecks,
    enabled: !!user,
  });

  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  const connectWebSocket = (onAuthenticated?: () => void) => {
    const accessToken = useAuthStore.getState().accessToken;
    if (!accessToken) return;
    const scheme = window.location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${scheme}://${window.location.host}/ws/battle`);

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "auth", token: accessToken }));
    };

    ws.onmessage = (event) => {
      if (wsRef.current !== ws) return;
      const message = JSON.parse(event.data);

      switch (message.type) {
        case "authenticated":
          onAuthenticated?.();
          break;
        case "battle_start":
          setBattleState(message.battle);
          setSelectedAttackerId(null);
          setSelectedPlayCardId(null);
          setIsSearching(false);
          break;
        case "state_update":
          setBattleState(message.battle);
          break;
        case "battle_end":
          setBattleState(message.battle);
          setSelectedAttackerId(null);
          setSelectedPlayCardId(null);
          setEnd({ winnerId: message.winnerId, disconnected: message.reason === "opponent_disconnected" });
          break;
        case "error":
          setNotice(battleErrors[message.code] ?? "invalidMove");
          setIsSearching(false);
          break;
      }
    };

    ws.onerror = () => {
      setNotice("connectionLost");
      setIsSearching(false);
    };

    ws.onclose = () => {
      if (wsRef.current === ws) setIsSearching(false);
    };

    wsRef.current = ws;
  };

  const handleFindMatch = () => {
    if (!selectedDeckId) {
      setNotice("pleaseSelectDeck");
      return;
    }

    setNotice(undefined);
    setIsSearching(true);
    connectWebSocket(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: "queue",
            payload: {
              userId: user?.id,
              deckId: selectedDeckId,
            },
          })
        );
      }
    });
  };

  const handleCancelSearch = () => {
    setNotice(undefined);
    setIsSearching(false);
    wsRef.current?.close();
    wsRef.current = null;
  };

  const handlePlayCard = ({ cardId, targetId }: RankedPlayOption) => {
    if (!battleState || wsRef.current?.readyState !== WebSocket.OPEN) return;
    setNotice(undefined);

    const action: PlayCardAction = {
      action: BattleAction.PLAY_CARD,
      cardId,
      targetId,
    };

    wsRef.current.send(
      JSON.stringify({
        type: "action",
        payload: action,
      })
    );
    setSelectedAttackerId(null);
    setSelectedPlayCardId(null);
  };

  const handleAttack = (attackerId: string, targetId: string) => {
    if (!battleState || wsRef.current?.readyState !== WebSocket.OPEN) return;
    setNotice(undefined);

    const action: AttackAction = {
      action: BattleAction.ATTACK,
      attackerId,
      targetId,
    };

    wsRef.current.send(
      JSON.stringify({
        type: "action",
        payload: action,
      })
    );
    setSelectedAttackerId(null);
  };

  const handleEndTurn = () => {
    if (!battleState || wsRef.current?.readyState !== WebSocket.OPEN) return;
    setNotice(undefined);

    setSelectedAttackerId(null);
    setSelectedPlayCardId(null);
    const action: EndTurnAction = {
      action: BattleAction.END_TURN,
    };

    wsRef.current.send(
      JSON.stringify({
        type: "action",
        payload: action,
      })
    );
  };

  // Correctly access player states using player1/player2
  const getMyState = (): BattlePlayerView | undefined => {
    if (!battleState || !user) return undefined;
    return battleState.player1.userId === user.id
      ? battleState.player1
      : battleState.player2;
  };

  const getOpponentState = (): BattlePlayerView | undefined => {
    if (!battleState || !user) return undefined;
    return battleState.player1.userId === user.id
      ? battleState.player2
      : battleState.player1;
  };

  // Correctly check if it's my turn using currentTurn (1 or 2)
  const checkIsMyTurn = (): boolean => {
    if (!battleState || !user) return false;
    const isPlayer1 = battleState.player1.userId === user.id;
    return (
      (battleState.currentTurn === 1 && isPlayer1) ||
      (battleState.currentTurn === 2 && !isPlayer1)
    );
  };

  const myState = getMyState();
  const opponentState = getOpponentState();
  const isMyTurn = checkIsMyTurn();
  const focusedUnit = myState?.board.find(({ id }) => id === selectedAttackerId);
  const selectedAttacker = focusedUnit && (myState?.readyAttackers?.includes(focusedUnit.id) ?? true) ? focusedUnit : undefined;
  const availableHand = myState?.hand ?? [];
  const playOptions = battleState?.playOptions ?? [];
  const selectedPlayCard = availableHand.find(({ id }) => id === selectedPlayCardId);
  const selectedPlayOptions = playOptions.filter(({ cardId }) => cardId === selectedPlayCardId);

  if (!battleState) {
    return (
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-white mb-2">{t("battleArena")}</h1>
        <Link to="/practice" className="mb-6 inline-block font-semibold text-amber-300 underline">{t("oldPractice")}</Link>
        {decksError && <p role="alert" className="mb-4 text-red-400">{localizedError(decksError, t, locale)}</p>}

        {notice && <p role="alert" className="game-alert">{t(notice)}</p>}
        {!isSearching ? (
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-bold text-white mb-4">
              {t("selectDeck")}
            </h2>

            <div className="space-y-3 mb-6">
              {decks?.map((deck) => (
                <button type="button"
                  key={deck.id} aria-pressed={selectedDeckId === deck.id}
                  onClick={() => setSelectedDeckId(deck.id)}
                  className={`block w-full p-4 text-left rounded cursor-pointer transition ${
                    selectedDeckId === deck.id
                      ? "bg-blue-600 text-white"
                      : "bg-gray-700 hover:bg-gray-600 text-gray-300"
                  }`}
                >
                  <div className="font-bold text-lg">{deckText(deck.name, deck.faction, locale, t)}</div>
                  <div className="text-sm opacity-75">
                    {factionText(deck.faction, t)} · {t("cardsCount", { count: deck.cards.length })}
                  </div>
                </button>
              ))}
            </div>

            <button
              onClick={handleFindMatch}
              disabled={!selectedDeckId}
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white font-bold py-4 rounded text-lg"
            >
              {t("findMatch")}
            </button>
          </div>
        ) : (
          <div className="bg-gray-800 rounded-lg p-12 text-center">
            <div className="inline-block animate-spin rounded-full h-16 w-16 border-4 border-gray-700 border-t-blue-500 mb-4"></div>
            <h2 className="text-2xl font-bold text-white mb-2">
              {t("searchingOpponent")}
            </h2>
            <p className="text-gray-400 mb-6">{t("searchMayTake")}</p>
            <button
              onClick={handleCancelSearch}
              className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded"
            >
              {t("cancel")}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      {notice && <p role="alert" className="game-alert">{t(notice)}</p>}
      {/* Battle Info */}
      <div className="bg-gray-800 rounded-lg p-4 mb-4">
        <div className="flex justify-between items-center">
          <div className="text-white">
            {t("rankedTurn", { turn: battleState.turnNumber })}
          </div>
          <div
            className={`font-bold ${isMyTurn ? "text-green-400" : "text-gray-400"}`}
          >
            {t(isMyTurn ? "pvpOwnTurn" : "pvpOtherTurn")}
          </div>
          <div className="text-white">
            {t("oldRound", { round: Math.ceil(battleState.turnNumber / 2) })}
          </div>
        </div>
      </div>

      {/* Opponent Side */}
      <div className="bg-gray-800 rounded-lg p-4 mb-4">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
          <div className="text-white">
            <div className="font-bold text-lg">
              {opponentState?.username || t("opponent")}
            </div>
            <div className="flex gap-4 text-sm">
              <span className="text-red-400">❤️ {opponentState?.health}</span>
              <span className="text-yellow-400">
                ⚡ {opponentState?.energy}
              </span>
              <span className="text-blue-400">
                🃏 {t("cardsCount", { count: opponentState?.handCount ?? 0 })}
              </span>
            </div>
          </div>
        </div>

        {selectedAttacker && opponentState && battleState.status === "in_progress" && isMyTurn && (
          <button
            onClick={() => handleAttack(selectedAttacker.id, opponentState.userId)}
            className="mb-3 rounded bg-red-700 px-4 py-2 text-white hover:bg-red-600"
          >
            {t("attackOpponent")}
          </button>
        )}

        {/* Opponent Board */}
        <div role="group" aria-label={t("rankedEnemyBoard")} className="ranked-grid mb-2">
          {opponentState?.board.map((card, index) =>
            card ? (
              <Card
                key={card.id}
                card={card}
                onClick={() => {
                  if (
                    isMyTurn && selectedAttacker
                  ) {
                    handleAttack(selectedAttacker.id, card.id);
                  }
                }}
              />
            ) : (
              <div
                key={index}
                className="h-48 border-2 border-dashed border-gray-700 rounded-lg"
              />
            )
          )}
        </div>
      </div>

      {/* My Side */}
      <div className="bg-gray-800 rounded-lg p-4">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
          <div className="text-white">
            <div className="font-bold text-lg">
              {myState?.username || t("you")}
            </div>
            <div className="flex gap-4 text-sm">
              <span className="text-red-400">❤️ {myState?.health}</span>
              <span className="text-yellow-400">⚡ {myState?.energy}</span>
              <span className="text-purple-400">
                💎 {t("discardCount", { count: myState?.graveyard.length ?? 0 })}
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => {
                if (wsRef.current?.readyState === WebSocket.OPEN) {
                  wsRef.current.send(JSON.stringify({
                    type: "action",
                    payload: { action: BattleAction.SURRENDER },
                  }));
                }
              }}
              disabled={battleState.status !== "in_progress"}
              className="bg-red-700 hover:bg-red-600 disabled:bg-gray-600 text-white px-4 py-3 rounded"
            >
              {t("surrender")}
            </button>
            <button
              onClick={handleEndTurn}
              disabled={!isMyTurn || battleState.status !== "in_progress"}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white font-bold px-6 py-3 rounded"
            >
              {t("rankedEndTurn")}
            </button>
          </div>
        </div>

        {/* My Board */}
        <div role="group" aria-label={t("rankedBoard")} className="ranked-grid mb-4">
          {myState?.board.map((card, index) =>
            card ? (
              <Card
                key={card.id}
                card={card}
              selected={selectedAttacker?.id === card.id}
                disabled={!isMyTurn || !(myState?.readyAttackers?.includes(card.id) ?? true)}
              onClick={() => {
                setSelectedPlayCardId(null);
                setSelectedAttackerId(card.id);
              }}
              />
            ) : (
              <div
                key={index}
                className="h-48 border-2 border-dashed border-gray-700 rounded-lg"
              />
            )
          )}
        </div>

        {/* My Hand */}
        <div>
          <div className="text-sm text-gray-400 mb-2">{t("rankedHand")}</div>
          <div className="flex gap-2 overflow-x-auto pb-2 min-w-0">
            {availableHand.map((card) => {
              const options = playOptions.filter(({ cardId }) => cardId === card.id);
              return (
                <div key={card.id} className="flex-shrink-0 w-32">
                  <Card card={card} disabled={!isMyTurn || options.length === 0} onClick={() => {
                    if (options.length === 1 && !options[0].targetId) {
                      handlePlayCard(options[0]);
                    } else {
                      setSelectedAttackerId(null);
                      setSelectedPlayCardId(card.id);
                    }
                  }} />
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {selectedPlayCard && selectedPlayOptions.length > 0 && (
        <GameDialog title={cardName(selectedPlayCard, locale)} onClose={() => setSelectedPlayCardId(null)} closeLabel={t("cancel")}>
          <div className="grid gap-2">
            {selectedPlayOptions.map((option) => {
              const targetIndex = opponentState?.board.findIndex(({ id }) => id === option.targetId) ?? -1;
              const target = opponentState?.board[targetIndex];
              if (option.targetId && !target) return null;
              return <button key={option.targetId ?? "direct"} type="button" className="game-button"
                onClick={() => handlePlayCard(option)}>
                {target
                  ? `${targetIndex + 1}. ${cardName(target, locale)} · ${t("statHealth", { count: target.health })} · ${t("energyCount", { count: option.cost })}`
                  : t("playCardEnergy", { count: option.cost })}
              </button>;
            })}
          </div>
        </GameDialog>
      )}
      {end && <GameDialog title={t("battleEnded")} onClose={() => {
        setEnd(null);
        setBattleState(null);
        setSelectedAttackerId(null);
      }}>
        <p>{t("battleWinner", { name: t(end.winnerId === user?.id ? "you" : "opponent") })}</p>
        {end.disconnected && <p>{t("disconnectedOpponent")}</p>}
      </GameDialog>}
    </div>
  );
}
