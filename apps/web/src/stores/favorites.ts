import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getLocalStorage } from "./storage";

interface FavoritesState {
  favorites: { send: string[]; receive: string[] };
  showFavoritesOnly: { send: boolean; receive: boolean };
}

interface FavoritesActions {
  toggleFavorite: (side: "send" | "receive", itemId: string) => void;
  isFavorite: (side: "send" | "receive", itemId: string) => boolean;
  clearFavorites: (side: "send" | "receive") => void;
  setShowFavoritesOnly: (side: "send" | "receive", show: boolean) => void;
}

export const useFavoritesStore = create<FavoritesState & FavoritesActions>()(
  persist(
    (set, get) => ({
      favorites: { send: [], receive: [] },
      showFavoritesOnly: { send: false, receive: false },

      toggleFavorite: (side, itemId) =>
        set((state) => {
          const current = state.favorites[side];
          const exists = current.includes(itemId);
          return {
            favorites: {
              ...state.favorites,
              [side]: exists
                ? current.filter((id) => id !== itemId)
                : [...current, itemId],
            },
          };
        }),

      isFavorite: (side, itemId) => get().favorites[side].includes(itemId),

      clearFavorites: (side) =>
        set((state) => ({
          favorites: { ...state.favorites, [side]: [] },
        })),

      setShowFavoritesOnly: (side, show) =>
        set((state) => ({
          showFavoritesOnly: { ...state.showFavoritesOnly, [side]: show },
        })),
    }),
    {
      name: "favorites",
      storage: createJSONStorage(getLocalStorage),
    },
  ),
);
