import type { Bot } from "@bloxswaps/database";
import type { ProvisionJob } from "@botops/src/types/emulator";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getLocalStorage } from "./storage";

/**
 * The host job each host is currently being followed on. Persisted because a provision clones and
 * cold-boots emulators for minutes: held in component state, a refresh or a tab change lost the job
 * id and with it the only handle on a job that is still running on the host.
 *
 * The host is the owner of job state — this is just the id to ask about, so a stale entry costs a
 * reader nothing worse than a job the host no longer recognises, which JobPanel already renders.
 */
interface JobsState {
  followed: Record<Bot["ip"], ProvisionJob["jobId"] | null>;
}

interface JobsActions {
  follow: (ip: Bot["ip"], jobId: ProvisionJob["jobId"] | null) => void;
}

export const useJobsStore = create<JobsState & JobsActions>()(
  persist(
    (set, get) => ({
      followed: {},

      follow: (ip, jobId) =>
        set({ followed: { ...get().followed, [ip]: jobId } }),
    }),
    {
      name: "botops-jobs",
      storage: createJSONStorage(getLocalStorage),
      partialize: ({ followed }) => ({ followed }),
      // The console renders per request on the server, where there is no followed job. Rehydrating
      // before the first client render would put a JobPanel in a tree the server rendered without
      // one, so the screen rehydrates after mount instead.
      skipHydration: true,
    },
  ),
);
