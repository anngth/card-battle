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
  const { user, logout } = useAuthStore();

  const { data: stats, isLoading } = useQuery({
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
    ? ((stats.wins / stats.totalBattles) * 100).toFixed(1)
    : "0.0";

  const handleLogout = () => {
    logout();
    window.location.href = "/login";
  };

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold text-white mb-6">Profile</h1>

      {/* User Info */}
      <div className="bg-gray-800 rounded-lg p-6 mb-6">
        <div className="flex items-center gap-6">
          <div className="w-24 h-24 bg-gray-700 rounded-full flex items-center justify-center text-4xl">
            👤
          </div>
          <div className="flex-1">
            <h2 className="text-2xl font-bold text-white mb-2">
              {user?.username}
            </h2>
            <div className="flex gap-4 text-sm text-gray-400">
              <div>
                <span className="font-semibold">Faction:</span>{" "}
                <span className="text-white">{user?.faction}</span>
              </div>
              <div>
                <span className="font-semibold">Level:</span>{" "}
                <span className="text-white">{user?.level}</span>
              </div>
              <div>
                <span className="font-semibold">Rating:</span>{" "}
                <span className="text-white">{user?.rating}</span>
              </div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded"
          >
            Logout
          </button>
        </div>
      </div>

      {/* Stats */}
      {isLoading ? (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-gray-700 border-t-blue-500"></div>
        </div>
      ) : (
        <>
          {/* Rating & Progress */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div className="bg-gray-800 rounded-lg p-6 text-center">
              <div className="text-sm text-gray-400 mb-2">Rating</div>
              <div className="text-4xl font-bold text-yellow-400">
                {user?.rating || 1000}
              </div>
            </div>
            <div className="bg-gray-800 rounded-lg p-6 text-center">
              <div className="text-sm text-gray-400 mb-2">Win Rate</div>
              <div className="text-4xl font-bold text-blue-400">{winRate}%</div>
            </div>
            <div className="bg-gray-800 rounded-lg p-6 text-center">
              <div className="text-sm text-gray-400 mb-2">Total Battles</div>
              <div className="text-4xl font-bold text-purple-400">
                {stats?.totalBattles || 0}
              </div>
            </div>
          </div>

          {/* Battle Statistics */}
          <div className="bg-gray-800 rounded-lg p-6 mb-6">
            <h3 className="text-xl font-bold text-white mb-4">
              Battle Statistics
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-gray-700 rounded-lg p-4 text-center">
                <div className="text-2xl mb-2">✅</div>
                <div className="text-2xl font-bold text-green-400">
                  {stats?.wins || 0}
                </div>
                <div className="text-sm text-gray-400">Wins</div>
              </div>
              <div className="bg-gray-700 rounded-lg p-4 text-center">
                <div className="text-2xl mb-2">❌</div>
                <div className="text-2xl font-bold text-red-400">
                  {stats?.losses || 0}
                </div>
                <div className="text-sm text-gray-400">Losses</div>
              </div>
              <div className="bg-gray-700 rounded-lg p-4 text-center">
                <div className="text-2xl mb-2">🔥</div>
                <div className="text-2xl font-bold text-orange-400">
                  {stats?.currentStreak || 0}
                </div>
                <div className="text-sm text-gray-400">Current Streak</div>
              </div>
              <div className="bg-gray-700 rounded-lg p-4 text-center">
                <div className="text-2xl mb-2">🏆</div>
                <div className="text-2xl font-bold text-yellow-400">
                  {stats?.bestStreak || 0}
                </div>
                <div className="text-sm text-gray-400">Best Streak</div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
