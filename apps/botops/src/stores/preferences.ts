import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Contrast, Density, StatusMode } from "../types/preferences";
import { getLocalStorage } from "./storage";

interface PreferencesState {
  density: Density;
  contrast: Contrast;
  statusMode: StatusMode;
}

interface PreferencesActions {
  setDensity: (density: Density) => void;
  setContrast: (contrast: Contrast) => void;
  setStatusMode: (statusMode: StatusMode) => void;
}

export const usePreferencesStore = create<
  PreferencesState & PreferencesActions
>()(
  persist(
    (set) => ({
      density: "compact",
      contrast: "normal",
      statusMode: "both",

      setDensity: (density) => set({ density }),
      setContrast: (contrast) => set({ contrast }),
      setStatusMode: (statusMode) => set({ statusMode }),
    }),
    {
      name: "botops-preferences",
      storage: createJSONStorage(getLocalStorage),
      partialize: ({ density, contrast, statusMode }) => ({
        density,
        contrast,
        statusMode,
      }),
    },
  ),
);
