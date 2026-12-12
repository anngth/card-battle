import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../api/client";

interface LeaderboardEntry {
  id: string;
  username: string;
  faction: string;
  rating: number;
  wins: number;
  losses: number;
  totalBattles: number;
}

export default function Leaderboard() {
  const { data: leaderboard, isLoading } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: async () => {
      const response = await apiClient.get<{ leaderboard: LeaderboardEntry[] }>(
        "/api/v1/users/leaderboard"
      );
      return response.data.leaderboard;
    },
  });

  const getRankColor = (rank: number) => {
    if (rank === 1) return "text-yellow-400";
    if (rank === 2) return "text-gray-300";
    if (rank === 3) return "text-orange-400";
    return "text-gray-400";
  };

  const getRankBadge = (rank: number) => {
    if (rank === 1) return "🥇";
    if (rank === 2) return "🥈";
    if (rank === 3) return "🥉";
    return `${rank}`;
  };

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold text-white mb-6">Leaderboard</h1>

      <div className="bg-gray-800 rounded-lg overflow-hidden">
        {/* Loading State */}
        {isLoading && (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-gray-700 border-t-blue-500"></div>
            <p className="text-gray-400 mt-4">Loading rankings...</p>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && (!leaderboard || leaderboard.length === 0) && (
          <div className="text-center py-12">
            <div className="text-6xl mb-4">🏆</div>
            <h2 className="text-2xl font-bold text-gray-400 mb-2">
              No rankings yet
            </h2>
            <p className="text-gray-500">Be the first to compete!</p>
          </div>
        )}

        {/* Leaderboard Table */}
        {!isLoading && leaderboard && leaderboard.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-700">
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                    Rank
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                    Player
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                    Faction
                  </th>
                  <th className="px-6 py-4 text-center text-xs font-medium text-gray-300 uppercase tracking-wider">
                    Rating
                  </th>
                  <th className="px-6 py-4 text-center text-xs font-medium text-gray-300 uppercase tracking-wider">
                    Wins
                  </th>
                  <th className="px-6 py-4 text-center text-xs font-medium text-gray-300 uppercase tracking-wider">
                    Losses
                  </th>
                  <th className="px-6 py-4 text-center text-xs font-medium text-gray-300 uppercase tracking-wider">
                    Win Rate
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700">
                {leaderboard.map((entry, index) => {
                  const rank = index + 1;
                  const winRate =
                    entry.totalBattles > 0
                      ? ((entry.wins / entry.totalBattles) * 100).toFixed(1)
                      : "0.0";

                  return (
                    <tr
                      key={entry.id}
                      className="hover:bg-gray-700/50 transition"
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div
                          className={`text-2xl font-bold ${getRankColor(rank)}`}
                        >
                          {getRankBadge(rank)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-white">
                          {entry.username}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-300">
                          {entry.faction}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="text-lg font-bold text-yellow-400">
                          {entry.rating}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="text-sm text-green-400">
                          {entry.wins}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="text-sm text-red-400">
                          {entry.losses}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="text-sm text-blue-400">{winRate}%</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
