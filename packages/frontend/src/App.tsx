import { Navigate, Outlet, RouterProvider, createBrowserRouter, isRouteErrorResponse, useLocation, useRouteError } from "react-router-dom";
import { useAuthStore } from "./store/auth";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Home from "./pages/Home";
import Collection from "./pages/Collection";
import DeckBuilder from "./pages/DeckBuilder";
import Battle from "./pages/Battle";
import Practice from "./pages/Practice";
import Leaderboard from "./pages/Leaderboard";
import Profile from "./pages/Profile";
import Layout from "./components/Layout";
import { ErrorScreen } from "./components/ErrorBoundary";

function RouteError() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />;
  return <ErrorScreen title="titleError" description="routeError" onRetry={() => window.location.reload()} />;
}

function NotFound() {
  return <ErrorScreen title="pageNotFound" description="pageNotFoundDescription" />;
}

function RequireAuth() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { pathname, search } = useLocation();
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace state={{ from: pathname + search }} />;
}

const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      {
        path: "/login",
        element: <Login />,
      },
      {
        path: "/register",
        element: <Register />,
      },
      {
        element: <RequireAuth />,
        children: [
          { path: "/practice", element: <Practice /> },
          {
            element: <Layout><Outlet /></Layout>,
            children: [
              { index: true, element: <Home /> },
              { path: "/collection", element: <Collection /> },
              { path: "/deck-builder", element: <DeckBuilder /> },
              { path: "/battle", element: <Battle /> },
              { path: "/leaderboard", element: <Leaderboard /> },
              { path: "/profile", element: <Profile /> },
            ],
          },
        ],
      },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
