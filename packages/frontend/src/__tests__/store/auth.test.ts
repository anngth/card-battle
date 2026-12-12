import { describe, it, expect, beforeEach } from "vitest";
import { useAuthStore, ClientUser } from "../../store/auth";
import { Faction } from "@tk/shared";

describe("Auth Store", () => {
  beforeEach(() => {
    localStorage.clear();
    // Reset store before each test
    useAuthStore.setState({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
    });
  });

  describe("Type Consistency", () => {
    it("should use ClientUser type that is compatible with Faction enum from shared", () => {
      const mockUser: ClientUser = {
        id: "test-id",
        username: "testuser",
        email: "test@example.com",
        level: 1,
        rating: 1000,
        faction: Faction.WEI,
      };

      // Verify the faction type is compatible with shared Faction enum
      expect(mockUser.faction).toBe(Faction.WEI);
      expect(Object.values(Faction)).toContain(mockUser.faction);
    });

    it("should store accessToken (not token) property", () => {
      const state = useAuthStore.getState();

      // Verify accessToken property exists
      expect("accessToken" in state).toBe(true);

      // Verify there's no 'token' property
      expect("token" in state).toBe(false);
    });

    it("restores the persisted session on rehydration", async () => {
      const mockUser: ClientUser = {
        id: "test-id",
        username: "testuser",
        email: "test@example.com",
        level: 1,
        rating: 1000,
        faction: Faction.SHU,
      };

      useAuthStore
        .getState()
        .setAuth(mockUser, "test-access-token", "test-refresh-token");

      const savedSession = localStorage.getItem("auth-storage");
      expect(savedSession).not.toBeNull();
      useAuthStore.getState().logout();
      localStorage.setItem("auth-storage", savedSession!);
      await useAuthStore.persist.rehydrate();

      const state = useAuthStore.getState();
      expect(state.user).toEqual(mockUser);
      expect(state.accessToken).toBe("test-access-token");
      expect(state.refreshToken).toBe("test-refresh-token");
      expect(state.isAuthenticated).toBe(true);
    });

    it("should clear all auth data on logout", () => {
      const mockUser: ClientUser = {
        id: "test-id",
        username: "testuser",
        email: "test@example.com",
        level: 1,
        rating: 1000,
        faction: Faction.WU,
      };

      useAuthStore
        .getState()
        .setAuth(mockUser, "test-access-token", "test-refresh-token");
      useAuthStore.getState().logout();

      const state = useAuthStore.getState();
      expect(state.user).toBeNull();
      expect(state.accessToken).toBeNull();
      expect(state.refreshToken).toBeNull();
      expect(state.isAuthenticated).toBe(false);
      const saved = JSON.parse(localStorage.getItem("auth-storage") ?? "{}");
      expect(saved.state).toMatchObject({
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
      });
    });
  });
});
