import { useTranslation } from "../i18n/locale";
import { factionText, localizedError } from "../i18n/gameText";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../api/client";
import { useAuthStore } from "../store/auth";

interface UserStats {
  userId: string;
  wins: number;
  losses: number;
  totalBattles: number;
  winRate: number;
  currentStreak: number;
  bestStreak: number;
}

export default function Profile() {
  const { t, locale, number } = useTranslation();
  const percent = new Intl.NumberFormat(locale, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const { user, logout } = useAuthStore();

  const { data: stats, isLoading, error, refetch } = useQuery({
    queryKey: ["stats", user?.id],
    queryFn: async () => {
      const response = await apiClient.get<{ stats: UserStats }>(
        `/api/v1/users/stats/${user?.id}`
      );
      return response.data.stats;
    },
    enabled: !!user?.id,
  });

  const winRate = stats?.totalBattles
    ? stats.wins / stats.totalBattles
    : 0;

  const handleLogout = () => {
    logout();
    window.location.href = "/login";
  };

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold text-white mb-6">{t("profile")}</h1>

      {/* User Info */}
      <div className="bg-gray-800 rounded-lg p-6 mb-6">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <div aria-hidden="true" className="w-14 h-14 flex-none bg-gray-700 rounded-full flex items-center justify-center text-3xl sm:w-24 sm:h-24 sm:text-4xl">
            👤
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-2xl font-bold text-white mb-2 break-words">
              {user?.username}
            </h2>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-400">
              <div>
                <span className="font-semibold">{t("faction")}</span>{" "}
                <span className="text-white">{user && factionText(user.faction, t)}</span>
              </div>
              <div>
                <span className="font-semibold">{t("level")}</span>{" "}
                <span className="text-white">{number(user?.level ?? 0)}</span>
              </div>
              <div>
                <span className="font-semibold">{t("rating")}</span>{" "}
                <span className="text-white">{number(user?.rating ?? 0)}</span>
              </div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded"
          >
            {t("logout")}
          </button>
        </div>
      </div>

      {/* Stats */}
      {isLoading ? (
        <div className="text-center py-12" role="status">
          <div aria-hidden="true" className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-gray-700 border-t-blue-500"></div>
          <p className="text-gray-400 mt-4">{t("profileLoading")}</p>
        </div>
      ) : error && !stats ? (
        <div className="game-panel game-alert flex items-center justify-between gap-3 p-4" role="alert">
          <p>{localizedError(error, t, locale)}</p>
          <button type="button" className="game-button" onClick={() => void refetch()}>{t("retry")}</button>
        </div>
      ) : (
        <>
          {/* Rating & Progress */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div className="bg-gray-800 rounded-lg p-6 text-center">
              <div className="text-sm text-gray-400 mb-2">{t("rating")}</div>
              <div className="text-4xl font-bold text-yellow-400">
                {number(user?.rating || 1000)}
              </div>
            </div>
            <div className="bg-gray-800 rounded-lg p-6 text-center">
              <div className="text-sm text-gray-400 mb-2">{t("winRate")}</div>
              <div className="text-4xl font-bold text-blue-400">{percent.format(winRate)}</div>
            </div>
            <div className="bg-gray-800 rounded-lg p-6 text-center">
              <div className="text-sm text-gray-400 mb-2">{t("totalBattles")}</div>
              <div className="text-4xl font-bold text-purple-400">
                {number(stats?.totalBattles || 0)}
              </div>
            </div>
          </div>

          {/* Battle Statistics */}
          <div className="bg-gray-800 rounded-lg p-6 mb-6">
            <h3 className="text-xl font-bold text-white mb-4">
              {t("battleStatistics")}
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-gray-700 rounded-lg p-4 text-center">
                <div className="text-2xl mb-2">✅</div>
                <div className="text-2xl font-bold text-green-400">
                  {number(stats?.wins || 0)}
                </div>
                <div className="text-sm text-gray-400">{t("wins")}</div>
              </div>
              <div className="bg-gray-700 rounded-lg p-4 text-center">
                <div className="text-2xl mb-2">❌</div>
                <div className="text-2xl font-bold text-red-400">
                  {number(stats?.losses || 0)}
                </div>
                <div className="text-sm text-gray-400">{t("losses")}</div>
              </div>
              <div className="bg-gray-700 rounded-lg p-4 text-center">
                <div className="text-2xl mb-2">🔥</div>
                <div className="text-2xl font-bold text-orange-400">
                  {number(stats?.currentStreak || 0)}
                </div>
                <div className="text-sm text-gray-400">{t("currentStreak")}</div>
              </div>
              <div className="bg-gray-700 rounded-lg p-4 text-center">
                <div className="text-2xl mb-2">🏆</div>
                <div className="text-2xl font-bold text-yellow-400">
                  {number(stats?.bestStreak || 0)}
                </div>
                <div className="text-sm text-gray-400">{t("bestStreak")}</div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
