import type { AccessTokenResponseDto } from "@bloxswaps/dto";
import { create } from "zustand";

type AccessToken = AccessTokenResponseDto["accessToken"];

interface TokenState {
  accessToken: AccessToken | null;
}

interface TokenActions {
  setAccessToken: (accessToken: AccessToken | null) => void;
}

// No persist middleware: a bearer token in localStorage or sessionStorage is readable by any
// injected script. Its own store because lib/api reads it and stores/auth already imports lib/api.
export const useTokenStore = create<TokenState & TokenActions>()((set) => ({
  accessToken: null,
  setAccessToken: (accessToken) => set({ accessToken }),
}));
