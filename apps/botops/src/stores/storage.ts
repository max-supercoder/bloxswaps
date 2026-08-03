import type { StateStorage } from "zustand/middleware";

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

// persist runs on the server too, where there is no localStorage — hand it a no-op instead
export function getLocalStorage(): StateStorage {
  if (typeof window === "undefined") return noopStorage;
  return localStorage;
}
