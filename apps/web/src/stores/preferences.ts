import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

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
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
