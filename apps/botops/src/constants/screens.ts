// Header copy, verbatim from the design. Keyed by screen, not route: Compare, Staggered restart
// and Bot detail have no nav entry, and each page passes its own key.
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
  lobby: {
    title: "Live server",
    description:
      "Players inside the selected bot's VIP server, with in-game actions",
  },
  events: {
    title: "Events",
    description: "The event stream, filterable and searchable",
  },
  hosts: {
    title: "Hosts",
    description: "Emulator hosts, adb reachability and the restart queue",
  },
  auth: {
    title: "Auth & cookies",
    description:
      "How many cookies each bot has on file, and injecting a fresh one",
  },
  captcha: {
    title: "Captcha queue",
    description: "Bots gated behind a Roblox captcha — needs a human",
  },
  incidents: {
    title: "Incidents",
    description: "Open alerts, who owns them, how old they are",
  },
  audit: {
    title: "Audit log",
    description: "Every admin action, who fired it and what came back",
  },
  compare: {
    title: "Compare bots",
    description: "Side by side on the signals that matter",
  },
  stagger: {
    title: "Staggered restart",
    description: "A restart plan that respects one power-cycle per host",
  },
  bot: { title: "Bot detail", description: "Health, timeline and actions" },
} as const;

// First path segment → SCREENS key, so the header can name the screen from the route instead of
// every page plumbing a title up into the layout. "/" is the overview, resolved by the caller.
// Segments must stay in step with ROUTES in ./nav.
export const SCREEN_BY_SEGMENT: Record<
  string,
  keyof typeof SCREENS | undefined
> = {
  fleet: "fleet",
  bots: "bot",
  "live-server": "lobby",
  events: "events",
  hosts: "hosts",
  "auth-cookies": "auth",
  captcha: "captcha",
  incidents: "incidents",
  audit: "audit",
  compare: "compare",
  "staggered-restart": "stagger",
};
