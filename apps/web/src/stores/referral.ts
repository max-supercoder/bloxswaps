import { create } from 'zustand';
import { apiService } from '../lib/api';
import { useAuthStore } from './auth';

interface ReferralState {
  isModalOpen: boolean;
  code: string;
  isLoading: boolean;
  error: string | null;
}

interface ReferralActions {
  openModal: (code?: string) => void;
  closeModal: () => void;
  setCode: (code: string) => void;
  submitCode: () => Promise<void>;
}

export const useReferralStore = create<ReferralState & ReferralActions>((set, get) => ({
  isModalOpen: false,
  code: '',
  isLoading: false,
  error: null,

  openModal: (code = '') => {
    const { isAuthenticated, user } = useAuthStore.getState();

    if (user?.appliedCode) {
      return;
    }

    if (isAuthenticated) {
      set({ isModalOpen: true, code, error: null });
    }
  },

  closeModal: () => set({ isModalOpen: false, code: '' }),

  setCode: (code) => set({ code }),

  submitCode: async () => {
    const { code } = get();
    if (!code) return;

    set({ isLoading: true, error: null });
    try {
      await apiService.affiliate.applyAffiliateCode(code);
      set({ isLoading: false, isModalOpen: false, code: '' });
      // set the code in the user store
      useAuthStore.getState().setAppliedCode(code);
      // Potentially add a success toast here
    } catch (error: any) {
      set({ isLoading: false, error: error.response?.data?.message || 'Failed to apply code' });
      throw error;
    }
  },
}));
