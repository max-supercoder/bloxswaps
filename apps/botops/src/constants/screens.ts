// Keyed by screen, not route — Compare, Staggered restart and Bot detail have no nav entry
export const SCREENS = {
  overview: {
    title: "Fleet overview",
    description:
      "Every bot, host and emulator in one place — refreshed every 5 seconds",
  },
  // {count} is the live bot count
  fleet: {
    title: "Fleet",
    description: "Sort, filter and act on all {count} bots",
  },
  hosts: {
    title: "Hosts",
    description: "Emulator hosts, adb reachability and the restart queue",
  },
  emulators: {
    title: "Emulators",
    description:
      "Provision, rename and rewire the MuMu instances on one host — read live over SSH",
  },
  bot: { title: "Bot detail", description: "Health, timeline and actions" },
} as const;

// First path segment → SCREENS key; keep in step with ROUTES in ./nav
export const SCREEN_BY_SEGMENT: Record<
  string,
  keyof typeof SCREENS | undefined
> = {
  fleet: "fleet",
  bots: "bot",
  hosts: "hosts",
  emulators: "emulators",
};
