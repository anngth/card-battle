import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import type {
  BattleView,
  BattlePlayerView,
  PlayCardAction,
  AttackAction,
  EndTurnAction,
} from "@tk/shared";
import { BattleAction } from "@tk/shared";
import Card from "../components/Card";
import { getDecks } from "../api/client";
import { useAuthStore } from "../store/auth";

export default function Battle() {
  const user = useAuthStore((state) => state.user);
  const [selectedDeckId, setSelectedDeckId] = useState<string>("");
  const [isSearching, setIsSearching] = useState(false);
  const [battleState, setBattleState] = useState<BattleView | null>(null);
  const [selectedCardIndex, setSelectedCardIndex] = useState<number | null>(
    null
  );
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
      console.log("WebSocket connected");
      ws.send(JSON.stringify({ type: "auth", token: accessToken }));
    };

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);

      switch (message.type) {
        case "authenticated":
          onAuthenticated?.();
          break;
        case "battle_start":
          setBattleState(message.battle);
          setIsSearching(false);
          break;
        case "state_update":
          setBattleState(message.battle);
          break;
        case "battle_end":
          setBattleState(message.battle);
          setTimeout(() => {
            alert(
              `Battle ended! Winner: ${message.winnerId === user?.id ? "You" : "Opponent"}`
            );
            setBattleState(null);
            setSelectedCardIndex(null);
          }, 1000);
          break;
        case "error":
          alert(message.message);
          setIsSearching(false);
          break;
      }
    };

    ws.onerror = (error) => {
      console.error("WebSocket error:", error);
      setIsSearching(false);
    };

    ws.onclose = () => {
      if (wsRef.current === ws) setIsSearching(false);
    };

    wsRef.current = ws;
  };

  const handleFindMatch = () => {
    if (!selectedDeckId) {
      alert("Please select a deck");
      return;
    }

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
    setIsSearching(false);
    wsRef.current?.close();
    wsRef.current = null;
  };

  const handlePlayCard = (cardId: string, position: number) => {
    if (!battleState || !wsRef.current) return;

    const action: PlayCardAction = {
      action: BattleAction.PLAY_CARD,
      cardId,
      position,
    };

    wsRef.current.send(
      JSON.stringify({
        type: "action",
        payload: action,
      })
    );
    setSelectedCardIndex(null);
  };

  const handleAttack = (attackerId: string, targetId: string) => {
    if (!battleState || !wsRef.current) return;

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
  };

  const handleEndTurn = () => {
    if (!battleState || !wsRef.current) return;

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
  const selectedAttacker = selectedCardIndex === null ? undefined : myState?.board[selectedCardIndex];

  if (!battleState) {
    return (
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-white mb-6">Battle Arena</h1>
        {decksError && <p role="alert" className="mb-4 text-red-400">{decksError.message}</p>}

        {!isSearching ? (
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-xl font-bold text-white mb-4">
              Select Your Deck
            </h2>

            <div className="space-y-3 mb-6">
              {decks?.map((deck) => (
                <div
                  key={deck.id}
                  onClick={() => setSelectedDeckId(deck.id)}
                  className={`p-4 rounded cursor-pointer transition ${
                    selectedDeckId === deck.id
                      ? "bg-blue-600 text-white"
                      : "bg-gray-700 hover:bg-gray-600 text-gray-300"
                  }`}
                >
                  <div className="font-bold text-lg">{deck.name}</div>
                  <div className="text-sm opacity-75">
                    {deck.faction} • {deck.cards.length} cards
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={handleFindMatch}
              disabled={!selectedDeckId}
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white font-bold py-4 rounded text-lg"
            >
              Find Match
            </button>
          </div>
        ) : (
          <div className="bg-gray-800 rounded-lg p-12 text-center">
            <div className="inline-block animate-spin rounded-full h-16 w-16 border-4 border-gray-700 border-t-blue-500 mb-4"></div>
            <h2 className="text-2xl font-bold text-white mb-2">
              Searching for opponent...
            </h2>
            <p className="text-gray-400 mb-6">This may take a moment</p>
            <button
              onClick={handleCancelSearch}
              className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      {/* Battle Info */}
      <div className="bg-gray-800 rounded-lg p-4 mb-4">
        <div className="flex justify-between items-center">
          <div className="text-white">
            <span className="font-bold">Turn:</span> {battleState.turnNumber}
          </div>
          <div
            className={`font-bold ${isMyTurn ? "text-green-400" : "text-gray-400"}`}
          >
            {isMyTurn ? "YOUR TURN" : "OPPONENT'S TURN"}
          </div>
          <div className="text-white">
            <span className="font-bold">Round:</span>{" "}
            {Math.floor(battleState.turnNumber / 2) + 1}
          </div>
        </div>
      </div>

      {/* Opponent Side */}
      <div className="bg-gray-800 rounded-lg p-4 mb-4">
        <div className="flex justify-between items-center mb-4">
          <div className="text-white">
            <div className="font-bold text-lg">
              {opponentState?.username || "Opponent"}
            </div>
            <div className="flex gap-4 text-sm">
              <span className="text-red-400">❤️ {opponentState?.health}</span>
              <span className="text-yellow-400">
                ⚡ {opponentState?.energy}
              </span>
              <span className="text-blue-400">
                🃏 {opponentState?.handCount} cards
              </span>
            </div>
          </div>
        </div>

        {selectedAttacker && opponentState && battleState.status === "in_progress" && isMyTurn && (
          <button
            onClick={() => handleAttack(selectedAttacker.id, opponentState.userId)}
            className="mb-3 rounded bg-red-700 px-4 py-2 text-white hover:bg-red-600"
          >
            Attack opponent
          </button>
        )}

        {/* Opponent Board */}
        <div className="grid grid-cols-5 gap-2 mb-2">
          {opponentState?.board.map((card, index) =>
            card ? (
              <Card
                key={card.id}
                card={card}
                onClick={() => {
                  if (
                    selectedCardIndex !== null &&
                    myState?.board[selectedCardIndex]
                  ) {
                    handleAttack(myState.board[selectedCardIndex]!.id, card.id);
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
        <div className="flex justify-between items-center mb-4">
          <div className="text-white">
            <div className="font-bold text-lg">
              {myState?.username || "You"}
            </div>
            <div className="flex gap-4 text-sm">
              <span className="text-red-400">❤️ {myState?.health}</span>
              <span className="text-yellow-400">⚡ {myState?.energy}</span>
              <span className="text-purple-400">
                💎 {myState?.graveyard.length} in graveyard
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
              Surrender
            </button>
            <button
              onClick={handleEndTurn}
              disabled={!isMyTurn || battleState.status !== "in_progress"}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white font-bold px-6 py-3 rounded"
            >
              End Turn
            </button>
          </div>
        </div>

        {/* My Board */}
        <div role="group" aria-label="Your board" className="grid grid-cols-5 gap-2 mb-4">
          {myState?.board.map((card, index) =>
            card ? (
              <Card
                key={card.id}
                card={card}
                selected={selectedCardIndex === index}
                onClick={() => isMyTurn && setSelectedCardIndex(index)}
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
          <div className="text-sm text-gray-400 mb-2">Your Hand</div>
          <div className="flex gap-2 overflow-x-auto pb-2">
            {myState?.hand?.map((card) => (
              <div key={card.id} className="flex-shrink-0 w-40">
                <Card
                  card={card}
                  onClick={() =>
                    isMyTurn &&
                    handlePlayCard(
                      card.id,
                      myState.board.findIndex((c) => c === null)
                    )
                  }
                  disabled={
                    !isMyTurn || (myState.energy || 0) < card.energyCost
                  }
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
