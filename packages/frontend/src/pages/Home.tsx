import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/auth';

export default function Home() {
  const { user } = useAuthStore();

  return (
    <div className="max-w-6xl mx-auto">
      <div className="text-center mb-12">
        <h1 className="text-5xl font-bold text-yellow-500 mb-4">
          Welcome to Three Kingdoms: Conquest
        </h1>
        <p className="text-xl text-gray-400">
          Master the art of strategy, collect legendary generals, and conquer the battlefield!
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-6 mb-12">
        <Link
          to="/collection"
          className="bg-gradient-to-br from-blue-800 to-blue-900 p-8 rounded-lg hover:scale-105 transition transform"
        >
          <h2 className="text-2xl font-bold mb-4">📦 Collection</h2>
          <p className="text-gray-300">View and manage your card collection</p>
        </Link>

        <Link
          to="/deck-builder"
          className="bg-gradient-to-br from-green-800 to-green-900 p-8 rounded-lg hover:scale-105 transition transform"
        >
          <h2 className="text-2xl font-bold mb-4">🎴 Deck Builder</h2>
          <p className="text-gray-300">Create powerful decks for battle</p>
        </Link>

        <Link
          to="/battle"
          className="bg-gradient-to-br from-red-800 to-red-900 p-8 rounded-lg hover:scale-105 transition transform"
        >
          <h2 className="text-2xl font-bold mb-4">⚔️ Battle</h2>
          <p className="text-gray-300">Challenge opponents in ranked matches</p>
        </Link>
      </div>

      <div className="bg-gray-800 rounded-lg p-8">
        <h2 className="text-3xl font-bold mb-6">Your Stats</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="text-center">
            <div className="text-4xl font-bold text-yellow-500">{user?.level}</div>
            <div className="text-gray-400">Level</div>
          </div>
          <div className="text-center">
            <div className="text-4xl font-bold text-blue-500">{user?.rating}</div>
            <div className="text-gray-400">Rating</div>
          </div>
          <div className="text-center">
            <div className="text-4xl font-bold text-green-500">{user?.faction}</div>
            <div className="text-gray-400">Faction</div>
          </div>
          <div className="text-center">
            <div className="text-4xl font-bold text-purple-500">0</div>
            <div className="text-gray-400">Wins</div>
          </div>
        </div>
      </div>

      <div className="mt-12 bg-gray-800 rounded-lg p-8">
        <h2 className="text-3xl font-bold mb-6">Latest News</h2>
        <div className="space-y-4">
          <div className="border-l-4 border-yellow-500 pl-4">
            <h3 className="text-xl font-bold">🎉 Welcome to the Beta!</h3>
            <p className="text-gray-400">
              Thank you for testing Three Kingdoms: Conquest. Your feedback is invaluable!
            </p>
          </div>
          <div className="border-l-4 border-blue-500 pl-4">
            <h3 className="text-xl font-bold">⚡ New Features Coming Soon</h3>
            <p className="text-gray-400">
              Alliance Wars, Trading System, and more exciting content on the way!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
