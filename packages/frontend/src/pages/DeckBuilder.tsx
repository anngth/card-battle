import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Card as CardType, Deck } from "@tk/shared";
import { Faction } from "@tk/shared";
import { apiClient, getCollection, getDecks } from "../api/client";
import { useAuthStore } from "../store/auth";
import CardArt from "../components/CardArt";

export default function DeckBuilder() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const decksKey = ["decks", user?.id];
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
  const [deckCards, setDeckCards] = useState<string[]>([]);
  const [deckName, setDeckName] = useState("");
  const [deckFaction, setDeckFaction] = useState<Faction>(Faction.WEI);
  const [isCreating, setIsCreating] = useState(false);

  const { data: decks, error: decksError } = useQuery({
    queryKey: decksKey,
    queryFn: getDecks,
    enabled: !!user,
  });

  const { data: collection, error: collectionError } = useQuery({
    queryKey: ["collection", user?.id],
    queryFn: () => getCollection(user!.id),
    enabled: !!user,
  });

  const createDeckMutation = useMutation({
    mutationFn: async (data: {
      name: string;
      faction: Faction;
      cards: string[];
    }) => {
      const response = await apiClient.post("/api/v1/decks", data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: decksKey });
      setIsCreating(false);
      setDeckName("");
      setDeckCards([]);
    },
  });

  const updateDeckMutation = useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Pick<Deck, "name" | "faction" | "cards">;
    }) => {
      const response = await apiClient.put(`/api/v1/decks/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: decksKey });
    },
  });

  const deleteDeckMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/api/v1/decks/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: decksKey });
      setSelectedDeckId(null);
      setDeckCards([]);
    },
  });

  const handleSelectDeck = (deck: Deck) => {
    setSelectedDeckId(deck.id);
    setDeckCards(deck.cards);
    setDeckName(deck.name);
    setDeckFaction(deck.faction);
    setIsCreating(false);
  };

  const handleCreateNew = () => {
    setIsCreating(true);
    setSelectedDeckId(null);
    setDeckCards([]);
    setDeckName("New Deck");
    setDeckFaction(user?.faction ?? Faction.WEI);
  };

  const handleAddCard = (cardId: string) => {
    if (deckCards.length >= 30) {
      alert("Deck cannot have more than 30 cards");
      return;
    }
    const count = deckCards.filter((id) => id === cardId).length;
    if (count >= 2) {
      alert("Cannot add more than 2 copies of the same card");
      return;
    }
    setDeckCards([...deckCards, cardId]);
  };

  const handleRemoveCard = (index: number) => {
    setDeckCards(deckCards.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    if (deckCards.length < 20) {
      alert("Deck must have at least 20 cards");
      return;
    }
    if (!deckName.trim()) {
      alert("Please enter a deck name");
      return;
    }

    if (isCreating) {
      createDeckMutation.mutate({
        name: deckName,
        faction: deckFaction,
        cards: deckCards,
      });
    } else if (selectedDeckId) {
      updateDeckMutation.mutate({
        id: selectedDeckId,
        data: { name: deckName, faction: deckFaction, cards: deckCards },
      });
    }
  };

  const deckCardsList = deckCards.flatMap((cardId, index) => {
    const card: CardType | undefined = collection?.find((entry) => entry.id === cardId);
    return card ? [{ card, index }] : [];
  });

  const availableCards = collection?.filter(
    (card) => card.faction === deckFaction || card.faction === Faction.NEUTRAL
  );
  const error = decksError ?? collectionError ?? createDeckMutation.error ??
    updateDeckMutation.error ?? deleteDeckMutation.error;

  return (
    <div className="max-w-7xl mx-auto">
      <h1 className="text-3xl font-bold text-white mb-6">Deck Builder</h1>
      {error && <p role="alert" className="mb-4 text-red-400">{error.message}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Deck List */}
        <div className="lg:col-span-1">
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-white">My Decks</h2>
              <button
                onClick={handleCreateNew}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded text-sm"
              >
                + New
              </button>
            </div>

            <div className="space-y-2">
              {decks?.map((deck) => (
                <div
                  key={deck.id}
                  onClick={() => handleSelectDeck(deck)}
                  className={`p-3 rounded cursor-pointer transition ${
                    selectedDeckId === deck.id
                      ? "bg-blue-600 text-white"
                      : "bg-gray-700 hover:bg-gray-600 text-gray-300"
                  }`}
                >
                  <div className="font-bold">{deck.name}</div>
                  <div className="text-sm opacity-75">
                    {deck.faction} • {deck.cards.length} cards
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Current Deck Info */}
          {(selectedDeckId || isCreating) && (
            <div className="bg-gray-800 rounded-lg p-4 mt-4">
              <h3 className="text-lg font-bold text-white mb-3">
                Deck Details
              </h3>

              <div className="space-y-3">
                <div>
                  <label htmlFor="deck-name" className="block text-sm text-gray-400 mb-1">
                    Deck Name
                  </label>
                  <input
                    id="deck-name"
                    type="text"
                    value={deckName}
                    onChange={(e) => setDeckName(e.target.value)}
                    className="w-full bg-gray-700 text-white rounded px-3 py-2 border border-gray-600"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-400 mb-1">
                    Faction
                  </label>
                  <select
                    value={deckFaction}
                    onChange={(e) => setDeckFaction(e.target.value as Faction)}
                    disabled={!isCreating}
                    className="w-full bg-gray-700 text-white rounded px-3 py-2 border border-gray-600 disabled:opacity-50"
                  >
                    <option value={Faction.WEI}>Wei</option>
                    <option value={Faction.SHU}>Shu</option>
                    <option value={Faction.WU}>Wu</option>
                  </select>
                </div>

                <div className="text-sm text-gray-400">
                  Cards: {deckCards.length} / 30 (min: 20)
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleSave}
                    disabled={deckCards.length < 20 || !deckName.trim()}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white px-4 py-2 rounded"
                  >
                    Save
                  </button>
                  {selectedDeckId && !isCreating && (
                    <button
                      onClick={() => {
                        if (confirm("Delete this deck?")) {
                          deleteDeckMutation.mutate(selectedDeckId);
                        }
                      }}
                      className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Current Deck Cards */}
        <div className="lg:col-span-1">
          <div className="bg-gray-800 rounded-lg p-4 h-full">
            <h2 className="text-xl font-bold text-white mb-4">
              Current Deck ({deckCards.length})
            </h2>

            {deckCardsList.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-4xl mb-2">📋</div>
                <p className="text-gray-400">Add cards to your deck</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {deckCardsList.map(({ card, index }) => (
                  <div
                    key={`${card.id}-${index}`}
                    className="flex items-center gap-2 bg-gray-700 p-2 rounded"
                  >
                    <CardArt card={card} className="block aspect-[8/5] w-12 flex-none rounded" />
                    <div className="min-w-0 flex-1 text-sm">
                      <div className="font-bold text-white">{card.name}</div>
                      <div className="text-gray-400 text-xs">
                        {card.type} • Cost: {card.energyCost}
                      </div>
                    </div>
                    <button
                      onClick={() => handleRemoveCard(index)}
                      className="bg-red-600 hover:bg-red-700 text-white px-2 py-1 rounded text-xs"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Available Cards */}
        <div className="lg:col-span-1">
          <div className="bg-gray-800 rounded-lg p-4">
            <h2 className="text-xl font-bold text-white mb-4">
              Available Cards
            </h2>

            <div className="grid grid-cols-1 gap-3 max-h-[600px] overflow-y-auto">
              {availableCards?.map((card) => {
                const count = deckCards.filter((id) => id === card.id).length;
                const maxCopies = Math.min(2, card.quantity);
                const description =
                  card.abilities[0]?.description || card.flavorText || "";
                return (
                  <div key={card.id} className="bg-gray-700 p-3 rounded">
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <CardArt card={card} className="block aspect-[8/5] w-14 flex-none rounded" />
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-white text-sm">
                          {card.name}
                        </div>
                        <div className="text-xs text-gray-400">
                          {card.type} • Cost: {card.energyCost} • {card.faction}
                        </div>
                      </div>
                      <button
                        onClick={() => handleAddCard(card.id)}
                        disabled={deckCards.length >= 30 || count >= maxCopies}
                        className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white px-3 py-1 rounded text-xs"
                      >
                        Add ({count}/{maxCopies})
                      </button>
                    </div>
                    <p className="text-xs text-gray-400">{description}</p>
                    <div className="flex gap-2 mt-2 text-xs">
                      <span className="text-red-400">⚔️ {card.attack}</span>
                      <span className="text-blue-400">🛡️ {card.health}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
