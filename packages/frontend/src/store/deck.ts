import { create } from "zustand";
import type { Deck } from "@tk/shared";
import { apiClient } from "../api/client";

interface DeckStore {
  decks: Deck[];
  currentDeck: Deck | null;
  isLoading: boolean;
  error: string | null;

  fetchDecks: () => Promise<void>;
  setCurrentDeck: (deck: Deck | null) => void;
  createDeck: (deck: {
    name: string;
    faction: string;
    cards: string[];
  }) => Promise<Deck | null>;
  updateDeck: (
    id: string,
    data: { name?: string; cards?: string[] }
  ) => Promise<Deck | null>;
  deleteDeck: (id: string) => Promise<boolean>;
  clearError: () => void;
}

export const useDeckStore = create<DeckStore>((set) => ({
  decks: [],
  currentDeck: null,
  isLoading: false,
  error: null,

  fetchDecks: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.get<{ decks: Deck[] }>("/api/v1/decks");
      set({ decks: response.data.decks, isLoading: false });
    } catch (err) {
      set({ error: String(err), isLoading: false });
    }
  },

  setCurrentDeck: (deck) => set({ currentDeck: deck }),

  createDeck: async (deckData) => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.post<{ deck: Deck }>(
        "/api/v1/decks",
        deckData
      );
      const newDeck = response.data.deck;
      set((state) => ({
        decks: [...state.decks, newDeck],
        isLoading: false,
      }));
      return newDeck;
    } catch (err) {
      set({ error: String(err), isLoading: false });
      return null;
    }
  },

  updateDeck: async (id, data) => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.put<{ deck: Deck }>(
        `/api/v1/decks/${id}`,
        data
      );
      const updatedDeck = response.data.deck;
      set((state) => ({
        decks: state.decks.map((d) => (d.id === id ? updatedDeck : d)),
        currentDeck:
          state.currentDeck?.id === id ? updatedDeck : state.currentDeck,
        isLoading: false,
      }));
      return updatedDeck;
    } catch (err) {
      set({ error: String(err), isLoading: false });
      return null;
    }
  },

  deleteDeck: async (id) => {
    set({ isLoading: true, error: null });
    try {
      await apiClient.delete(`/api/v1/decks/${id}`);
      set((state) => ({
        decks: state.decks.filter((d) => d.id !== id),
        currentDeck: state.currentDeck?.id === id ? null : state.currentDeck,
        isLoading: false,
      }));
      return true;
    } catch (err) {
      set({ error: String(err), isLoading: false });
      return false;
    }
  },

  clearError: () => set({ error: null }),
}));
