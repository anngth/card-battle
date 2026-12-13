import { useTranslation } from "../i18n/locale";
import { factionText, localizedError } from "../i18n/gameText";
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
  const { t, locale, number } = useTranslation();
  const percent = new Intl.NumberFormat(locale, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const { data: leaderboard, isLoading, error, refetch } = useQuery({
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
    return number(rank);
  };

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold text-white mb-6">{t("leaderboard")}</h1>

      <div className="bg-gray-800 rounded-lg overflow-hidden">
        {/* Loading State */}
        {isLoading && (
          <div className="text-center py-12" role="status">
            <div aria-hidden="true" className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-gray-700 border-t-blue-500"></div>
            <p className="text-gray-400 mt-4">{t("rankingsLoading")}</p>
          </div>
        )}

        {/* Empty State */}
        {error && !leaderboard && (
          <div className="game-alert flex items-center justify-between gap-3 p-4" role="alert">
            <p>{localizedError(error, t, locale)}</p>
            <button type="button" className="game-button" onClick={() => void refetch()}>{t("retry")}</button>
          </div>
        )}
        {!isLoading && !error && (!leaderboard || leaderboard.length === 0) && (
          <div className="text-center py-12">
            <div className="text-6xl mb-4">🏆</div>
            <h2 className="text-2xl font-bold text-gray-400 mb-2">
              {t("emptyRankings")}
            </h2>
            <p className="text-gray-500">{t("firstCompetitor")}</p>
          </div>
        )}

        {/* Leaderboard Table */}
        {!isLoading && leaderboard && leaderboard.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-700">
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                    {t("rank")}
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                    {t("rankPlayer")}
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                    {t("faction")}
                  </th>
                  <th className="px-6 py-4 text-center text-xs font-medium text-gray-300 uppercase tracking-wider">
                    {t("rating")}
                  </th>
                  <th className="px-6 py-4 text-center text-xs font-medium text-gray-300 uppercase tracking-wider">
                    {t("wins")}
                  </th>
                  <th className="px-6 py-4 text-center text-xs font-medium text-gray-300 uppercase tracking-wider">
                    {t("losses")}
                  </th>
                  <th className="px-6 py-4 text-center text-xs font-medium text-gray-300 uppercase tracking-wider">
                    {t("winRate")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700">
                {leaderboard.map((entry, index) => {
                  const rank = index + 1;
                  const winRate =
                    entry.totalBattles > 0
                      ? entry.wins / entry.totalBattles
                      : 0;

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
                          {factionText(entry.faction, t)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="text-lg font-bold text-yellow-400">
                          {number(entry.rating)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="text-sm text-green-400">
                          {number(entry.wins)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="text-sm text-red-400">
                          {number(entry.losses)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="text-sm text-blue-400">{percent.format(winRate)}</div>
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
