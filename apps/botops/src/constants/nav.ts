import type { Bot } from "@bloxswaps/database";
import type { Route } from "next";
import { LOBBY_BOT_PARAM } from "./lobby";

// `icon` is the @phosphor-icons/react export name; `counter` names the live count the item shows
// on its right edge (bots is muted, captcha is amber, incidents is danger).
export const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: "Gauge", counter: null },
  { href: "/fleet", label: "Fleet", icon: "ListDashes", counter: "bots" },
  {
    href: "/live-server",
    label: "Live server",
    icon: "UsersThree",
    counter: null,
  },
  { href: "/events", label: "Events", icon: "Pulse", counter: null },
  { href: "/hosts", label: "Hosts", icon: "HardDrives", counter: null },
  {
    href: "/auth-cookies",
    label: "Auth & cookies",
    icon: "Cookie",
    counter: null,
  },
  {
    href: "/captcha",
    label: "Captcha",
    icon: "ShieldWarning",
    counter: "captcha",
  },
  {
    href: "/incidents",
    label: "Incidents",
    icon: "Siren",
    counter: "incidents",
  },
  { href: "/audit", label: "Audit log", icon: "ListChecks", counter: null },
] as const;

// The three screens with no nav entry, plus Fleet, which Compare and Staggered restart both link
// back to. Their paths live here so the palette, the fleet rows and the bulk bar cannot drift from
// the pages themselves.
// `typedRoutes` rejects an interpolated slug because a bare `string` could carry a `/` or a `?` and
// silently address a different route. Encoding the id removes both, which is what makes the
// assertion true rather than merely convenient.
export const ROUTES = {
  bot: (botId: Bot["id"]) => `/bots/${encodeURIComponent(botId)}` as Route,
  fleet: "/fleet",
  // Live server has a nav entry, but only this form opens it on a named bot
  liveServer: (botId: Bot["id"]) =>
    `/live-server?${LOBBY_BOT_PARAM}=${encodeURIComponent(botId)}` as Route,
  compare: "/compare",
  stagger: "/staggered-restart",
} as const;
