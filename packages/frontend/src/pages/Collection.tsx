import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Card as CardType } from "@tk/shared";
import { Faction } from "@tk/shared";
import Card from "../components/Card";
import { apiClient } from "../api/client";

export default function Collection() {
  const [filterFaction, setFilterFaction] = useState<Faction | "ALL">("ALL");
  const [filterType, setFilterType] = useState<string>("ALL");

  const { data: collection, isLoading } = useQuery({
    queryKey: ["collection"],
    queryFn: async () => {
      const response = await apiClient.get("/api/cards/collection");
      return response.data as CardType[];
    },
  });

  const filteredCards = collection?.filter((card) => {
    if (filterFaction !== "ALL" && card.faction !== filterFaction) return false;
    if (filterType !== "ALL" && card.type !== filterType) return false;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto">
      <h1 className="text-3xl font-bold text-white mb-6">Card Collection</h1>

      {/* Filters */}
      <div className="bg-gray-800 rounded-lg p-4 mb-6">
        <div className="flex flex-wrap gap-4">
          {/* Faction Filter */}
          <div>
            <label className="block text-sm text-gray-400 mb-2">Faction</label>
            <select
              value={filterFaction}
              onChange={(e) =>
                setFilterFaction(e.target.value as Faction | "ALL")
              }
              className="bg-gray-700 text-white rounded px-3 py-2 border border-gray-600"
            >
              <option value="ALL">All Factions</option>
              <option value="WEI">Wei</option>
              <option value="SHU">Shu</option>
              <option value="WU">Wu</option>
              <option value="NEUTRAL">Neutral</option>
            </select>
          </div>

          {/* Type Filter */}
          <div>
            <label className="block text-sm text-gray-400 mb-2">Type</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="bg-gray-700 text-white rounded px-3 py-2 border border-gray-600"
            >
              <option value="ALL">All Types</option>
              <option value="OFFICER">Officer</option>
              <option value="TACTIC">Tactic</option>
              <option value="EVENT">Event</option>
            </select>
          </div>

          {/* Stats */}
          <div className="ml-auto flex items-end">
            <div className="text-right">
              <div className="text-sm text-gray-400">Total Cards</div>
              <div className="text-2xl font-bold text-white">
                {collection?.length || 0}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-gray-700 border-t-blue-500"></div>
          <p className="text-gray-400 mt-4">Loading collection...</p>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && (!filteredCards || filteredCards.length === 0) && (
        <div className="text-center py-12">
          <div className="text-6xl mb-4">📦</div>
          <h2 className="text-2xl font-bold text-gray-400 mb-2">
            No cards found
          </h2>
          <p className="text-gray-500">
            {filterFaction !== "ALL" || filterType !== "ALL"
              ? "Try adjusting your filters"
              : "Start playing to collect cards!"}
          </p>
        </div>
      )}

      {/* Card Grid */}
      {!isLoading && filteredCards && filteredCards.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filteredCards.map((card) => (
            <Card key={card.id} card={card} />
          ))}
        </div>
      )}
    </div>
  );
}
