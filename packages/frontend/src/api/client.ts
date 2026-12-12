import { useAuthStore, ClientUser } from "../store/auth";
import type { Card, Deck, UserCard } from "@tk/shared";

const API_BASE = "";

async function refreshAccessToken(): Promise<boolean> {
  const { refreshToken } = useAuthStore.getState();
  if (!refreshToken) return false;

  try {
    const response = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });

    if (response.ok) {
      const { accessToken } = await response.json();
      useAuthStore.setState({ accessToken });
      return true;
    }
  } catch {
    // Refresh failed
  }
  return false;
}

async function request<T = unknown>(
  url: string,
  options: RequestInit = {},
  retryOnUnauthorized = true
): Promise<{ data: T }> {
  const { accessToken } = useAuthStore.getState();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };

  if (accessToken) {
    headers["Authorization"] = `Bearer ${accessToken}`;
  }

  const response = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers,
  });

  // Handle 401 - try to refresh token
  if (response.status === 401 && retryOnUnauthorized) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      // Retry the request with new token
      return request<T>(url, options, false);
    }

    // Refresh failed - logout and redirect
    useAuthStore.getState().logout();
    window.location.href = "/login";
    throw new Error("Session expired. Please login again.");
  }

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ error: "Request failed" }));
    throw new Error(error.error || "Request failed");
  }

  const data = await response.json();
  return { data };
}

export const apiClient = {
  async get<T = unknown>(url: string) {
    return request<T>(url, { method: "GET" });
  },

  async post<T = unknown>(url: string, data?: unknown) {
    return request<T>(url, {
      method: "POST",
      body: data ? JSON.stringify(data) : undefined,
    });
  },

  async put<T = unknown>(url: string, data?: unknown) {
    return request<T>(url, {
      method: "PUT",
      body: data ? JSON.stringify(data) : undefined,
    });
  },

  async delete<T = unknown>(url: string) {
    return request<T>(url, { method: "DELETE" });
  },
};

export type CollectionCard = Card & Pick<UserCard, "quantity">;

export async function getCollection(userId: string): Promise<CollectionCard[]> {
  const { data } = await apiClient.get<{ collection: CollectionCard[] }>(
    `/api/v1/cards/collection/${encodeURIComponent(userId)}`
  );
  return data.collection;
}

export async function getDecks(): Promise<Deck[]> {
  const { data } = await apiClient.get<{ decks: Deck[] }>("/api/v1/decks");
  return data.decks;
}

// Auth API helpers
interface AuthResponse {
  user: ClientUser;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export const api = {
  async login(email: string, password: string): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>("/api/v1/auth/login", {
      email,
      password,
    });
    return response.data;
  },

  async register(data: {
    username: string;
    email: string;
    password: string;
    faction: string;
  }): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>(
      "/api/v1/auth/register",
      data
    );
    return response.data;
  },

  async refreshToken(
    refreshToken: string
  ): Promise<{ accessToken: string; expiresIn: number }> {
    const response = await apiClient.post<{
      accessToken: string;
      expiresIn: number;
    }>("/api/v1/auth/refresh", { refreshToken });
    return response.data;
  },
};
