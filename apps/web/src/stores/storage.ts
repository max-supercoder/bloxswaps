import type { StateStorage } from "zustand/middleware";

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

function getBrowserStorage(kind: "local" | "session"): StateStorage {
  if (typeof window === "undefined") {
    return noopStorage;
  }

  return kind === "local" ? localStorage : sessionStorage;
}

export function getLocalStorage(): StateStorage {
  return getBrowserStorage("local");
}

export function getSessionStorage(): StateStorage {
  return getBrowserStorage("session");
}
