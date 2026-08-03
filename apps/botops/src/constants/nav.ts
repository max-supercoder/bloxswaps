import type { Bot } from "@bloxswaps/database";
import type { Route } from "next";

// `icon` is the @phosphor-icons/react export name; `counter` names the live count on the right edge
export const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: "Gauge", counter: null },
  { href: "/fleet", label: "Fleet", icon: "ListDashes", counter: "bots" },
  { href: "/hosts", label: "Hosts", icon: "HardDrives", counter: null },
  {
    href: "/auth-cookies",
    label: "Auth & cookies",
    icon: "Cookie",
    counter: null,
  },
  {
    href: "/incidents",
    label: "Incidents",
    icon: "Siren",
    counter: "incidents",
  },
] as const;

// encodeURIComponent is what makes `as Route` honest — typedRoutes rejects a raw interpolated slug
export const ROUTES = {
  bot: (botId: Bot["id"]) => `/bots/${encodeURIComponent(botId)}` as Route,
  fleet: "/fleet",
  // Live server has a nav entry, but only this form opens it on a named bot
  compare: "/compare",
  stagger: "/staggered-restart",
} as const;
