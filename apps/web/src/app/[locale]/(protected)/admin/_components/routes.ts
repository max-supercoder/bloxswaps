import type { Route } from "next";

/**
 * A destination inside the admin, typed for `router.push`.
 *
 * Every page in this app lives under `[locale]`, so Next's typed-route union holds
 * `/[locale]/admin/...` and never a bare `/admin/...` — which is what the admin actually navigates
 * to, being English-only and reached without a locale prefix. The `[locale]/[...rest]` catch-all
 * used to widen that union to `/${string}` and swallow the mismatch; with it gone the cast has to
 * be explicit, and one here beats one at each of the sixteen call sites.
 */
export const adminRoute = (path: `/admin${string}`) => path as Route;
