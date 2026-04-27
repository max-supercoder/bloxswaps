import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getLocalStorage } from "./storage";

interface PreferencesState {
  hideAddBotWarning: boolean;
}

interface PreferencesActions {
  setHideAddBotWarning: (hide: boolean) => void;
}

export const usePreferencesStore = create<
  PreferencesState & PreferencesActions
>()(
  persist(
    (set) => ({
      hideAddBotWarning: false,

      setHideAddBotWarning: (hide) => set({ hideAddBotWarning: hide }),
    }),
    {
      name: "preferences",
      storage: createJSONStorage(getLocalStorage),
    },
  ),
);
