import { create } from "zustand";

interface BlogAlternatesState {
  alternates: Record<string, string>; // locale -> slug
  setAlternates: (alternates: Record<string, string>) => void;
  clear: () => void;
}

export const useBlogAlternatesStore = create<BlogAlternatesState>((set) => ({
  alternates: {},
  setAlternates: (alternates) => set({ alternates }),
  clear: () => set({ alternates: {} }),
}));
