import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Faction } from "@tk/shared";

// Client-side user type (subset of full User, without sensitive fields)
export interface ClientUser {
  id: string;
  username: string;
  email: string;
  level: number;
  rating: number;
  faction: Faction;
}

interface AuthState {
  user: ClientUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  setAuth: (
    user: ClientUser,
    accessToken: string,
    refreshToken: string
  ) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      setAuth: (user, accessToken, refreshToken) =>
        set({ user, accessToken, refreshToken, isAuthenticated: true }),
      logout: () =>
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
        }),
    }),
    {
      name: "auth-storage",
    }
  )
);
