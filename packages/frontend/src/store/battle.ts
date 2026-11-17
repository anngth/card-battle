import { create } from "zustand";
import type {
  BattleState,
  AbilityResult,
  AppliedEffect,
  Card,
} from "@tk/shared";

interface PendingAbility {
  cardId: string;
  abilityId: string;
  validTargets: string[];
}

interface BattleStore {
  battleState: BattleState | null;
  isSearching: boolean;
  selectedDeckId: string | null;
  wsConnection: WebSocket | null;
  pendingAbility: PendingAbility | null;
  lastAbilityResult: AbilityResult | null;
  currentEffect: AppliedEffect | null;

  setBattleState: (state: BattleState | null) => void;
  setSearching: (searching: boolean) => void;
  setSelectedDeck: (deckId: string | null) => void;
  setWsConnection: (ws: WebSocket | null) => void;
  setPendingAbility: (ability: PendingAbility | null) => void;
  setLastAbilityResult: (result: AbilityResult | null) => void;
  setCurrentEffect: (effect: AppliedEffect | null) => void;
  handleAbilityExecuted: (result: AbilityResult) => void;
  updateCardState: (cardId: string, updates: Partial<Card>) => void;
  reset: () => void;
}

export const useBattleStore = create<BattleStore>((set, get) => ({
  battleState: null,
  isSearching: false,
  selectedDeckId: null,
  wsConnection: null,
  pendingAbility: null,
  lastAbilityResult: null,
  currentEffect: null,

  setBattleState: (state) => set({ battleState: state }),
  setSearching: (searching) => set({ isSearching: searching }),
  setSelectedDeck: (deckId) => set({ selectedDeckId: deckId }),
  setWsConnection: (ws) => set({ wsConnection: ws }),
  setPendingAbility: (ability) => set({ pendingAbility: ability }),
  setLastAbilityResult: (result) => set({ lastAbilityResult: result }),
  setCurrentEffect: (effect) => set({ currentEffect: effect }),

  handleAbilityExecuted: (result) => {
    set({ lastAbilityResult: result });

    // Show effects one by one with animation
    if (result.effects.length > 0) {
      let index = 0;
      const showNextEffect = () => {
        if (index < result.effects.length) {
          set({ currentEffect: result.effects[index] });
          index++;
          setTimeout(() => {
            set({ currentEffect: null });
            setTimeout(showNextEffect, 200);
          }, 1000);
        }
      };
      showNextEffect();
    }

    // Clear pending ability after execution
    set({ pendingAbility: null });
  },

  updateCardState: (cardId, updates) => {
    const { battleState } = get();
    if (!battleState) return;

    const updateCards = (cards: Card[]): Card[] =>
      cards.map((card) =>
        card.id === cardId ? { ...card, ...updates } : card,
      );

    set({
      battleState: {
        ...battleState,
        player1: {
          ...battleState.player1,
          board: updateCards(battleState.player1.board),
        },
        player2: {
          ...battleState.player2,
          board: updateCards(battleState.player2.board),
        },
      },
    });
  },

  reset: () =>
    set({
      battleState: null,
      isSearching: false,
      selectedDeckId: null,
      wsConnection: null,
      pendingAbility: null,
      lastAbilityResult: null,
      currentEffect: null,
    }),
}));
