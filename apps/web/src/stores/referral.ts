import { AxiosError } from "axios";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { apiService } from "../lib/api";
import { useAuthStore } from "./auth";

interface ReferralState {
  isModalOpen: boolean;
  code: string;
  isLoading: boolean;
  error: string | null;
  // Progress tracking for animations
  previousProgress: number;
  lastCheckpoint: number;
  lastProgressUpdate: number;
}

interface ReferralActions {
  openModal: (code?: string) => void;
  closeModal: () => void;
  setCode: (code: string) => void;
  submitCode: () => Promise<void>;
  // Progress tracking actions
  updateProgress: (currentProgress: number) => {
    progressGained: number;
    checkpointReached: number | null;
  };
  resetProgress: () => void;
}

export const useReferralStore = create<ReferralState & ReferralActions>()(
  persist(
    (set, get) => ({
      isModalOpen: false,
      code: "",
      isLoading: false,
      error: null,
      previousProgress: 0,
      lastCheckpoint: 0,
      lastProgressUpdate: 0,

      openModal: (code = "") => {
        const { isAuthenticated, user } = useAuthStore.getState();

        if (user?.appliedCode) {
          return;
        }

        if (isAuthenticated) {
          set({ isModalOpen: true, code, error: null });
        }
      },

      closeModal: () => set({ isModalOpen: false, code: "" }),

      setCode: (code) => set({ code }),

      submitCode: async () => {
        const { code } = get();
        if (!code) return;

        set({ isLoading: true, error: null });
        try {
          await apiService.affiliate.applyAffiliateCode(code);
          set({ isLoading: false, isModalOpen: false, code: "" });
          // set the code in the user store
          useAuthStore.getState().setAppliedCode(code);
          // Potentially add a success toast here
        } catch (error: unknown) {
          set({
            isLoading: false,
            error:
              error instanceof AxiosError
                ? error.response?.data?.message || "Failed to apply code"
                : "Failed to apply code",
          });
          throw error;
        }
      },

      updateProgress: (currentProgress: number) => {
        const { previousProgress, lastCheckpoint } = get();
        const progressGained = Math.max(0, currentProgress - previousProgress);

        // Check if a checkpoint was reached
        const checkpoints = [100, 500, 1000];
        let checkpointReached: number | null = null;

        for (const checkpoint of checkpoints) {
          if (
            previousProgress < checkpoint &&
            currentProgress >= checkpoint &&
            checkpoint > lastCheckpoint
          ) {
            checkpointReached = checkpoint;
            break;
          }
        }

        // Update the store
        set({
          previousProgress: currentProgress,
          lastCheckpoint: checkpointReached || lastCheckpoint,
          lastProgressUpdate: Date.now(),
        });

        return {
          progressGained,
          checkpointReached,
        };
      },

      resetProgress: () => {
        set({
          previousProgress: 0,
          lastCheckpoint: 0,
          lastProgressUpdate: 0,
        });
      },
    }),
    {
      name: "referral-storage",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        // Only persist progress-related data
        previousProgress: state.previousProgress,
        lastCheckpoint: state.lastCheckpoint,
        lastProgressUpdate: state.lastProgressUpdate,
      }),
    },
  ),
);
