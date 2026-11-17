import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/auth';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuthStore();

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <nav className="bg-gray-800 border-b border-gray-700 shadow-lg">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-8">
              <Link to="/" className="text-2xl font-bold text-yellow-500">
                Three Kingdoms: Conquest
              </Link>
              <div className="flex space-x-4">
                <Link to="/" className="hover:text-yellow-500 transition">
                  Home
                </Link>
                <Link to="/collection" className="hover:text-yellow-500 transition">
                  Collection
                </Link>
                <Link to="/deck-builder" className="hover:text-yellow-500 transition">
                  Deck Builder
                </Link>
                <Link to="/battle" className="hover:text-yellow-500 transition">
                  Battle
                </Link>
                <Link to="/leaderboard" className="hover:text-yellow-500 transition">
                  Leaderboard
                </Link>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <Link to="/profile" className="flex items-center space-x-2 hover:text-yellow-500 transition">
                <span>{user?.username}</span>
                <span className="px-2 py-1 bg-gray-700 rounded text-sm">Lv {user?.level}</span>
                <span className="px-2 py-1 bg-blue-600 rounded text-sm">{user?.rating} MMR</span>
              </Link>
              <button
                onClick={logout}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded transition"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </nav>
      
      <main className="container mx-auto px-4 py-8">
        {children}
      </main>
    </div>
  );
}
