import type { Bot } from "@bloxswaps/database";
import type { Route } from "next";

// `icon` is the @phosphor-icons/react export name; `counter` names the live count on the right edge
export const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: "Gauge", counter: null },
  { href: "/fleet", label: "Fleet", icon: "ListDashes", counter: "bots" },
  {
    href: "/emulators",
    label: "Emulators",
    icon: "DeviceMobile",
    counter: null,
  },
  {
    href: "/impersonators",
    label: "Impersonators",
    icon: "UserFocus",
    counter: null,
  },
] as const;

// encodeURIComponent is what makes `as Route` honest — typedRoutes rejects a raw interpolated slug
export const ROUTES = {
  bot: (botId: Bot["id"]) => `/bots/${encodeURIComponent(botId)}` as Route,
  fleet: "/fleet",
} as const;
