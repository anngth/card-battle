import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/auth';
import Login from './pages/Login';
import Register from './pages/Register';
import Home from './pages/Home';
import Collection from './pages/Collection';
import DeckBuilder from './pages/DeckBuilder';
import Battle from './pages/Battle';
import Leaderboard from './pages/Leaderboard';
import Profile from './pages/Profile';
import Layout from './components/Layout';

function App() {
  const { isAuthenticated } = useAuthStore();

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      
      <Route
        path="/"
        element={
          isAuthenticated ? (
            <Layout>
              <Home />
            </Layout>
          ) : (
            <Navigate to="/login" />
          )
        }
      />
      
      <Route
        path="/collection"
        element={
          isAuthenticated ? (
            <Layout>
              <Collection />
            </Layout>
          ) : (
            <Navigate to="/login" />
          )
        }
      />
      
      <Route
        path="/deck-builder"
        element={
          isAuthenticated ? (
            <Layout>
              <DeckBuilder />
            </Layout>
          ) : (
            <Navigate to="/login" />
          )
        }
      />
      
      <Route
        path="/battle"
        element={
          isAuthenticated ? (
            <Layout>
              <Battle />
            </Layout>
          ) : (
            <Navigate to="/login" />
          )
        }
      />
      
      <Route
        path="/leaderboard"
        element={
          isAuthenticated ? (
            <Layout>
              <Leaderboard />
            </Layout>
          ) : (
            <Navigate to="/login" />
          )
        }
      />
      
      <Route
        path="/profile"
        element={
          isAuthenticated ? (
            <Layout>
              <Profile />
            </Layout>
          ) : (
            <Navigate to="/login" />
          )
        }
      />
    </Routes>
  );
}

export default App;
