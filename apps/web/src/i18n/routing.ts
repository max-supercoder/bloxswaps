import { defaultLocale, locales } from "@web/data/i18n-shared.config";
import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  // A list of all locales that are supported
  locales: locales,

  // Used when no locale matches
  defaultLocale: defaultLocale,
  localePrefix: "as-needed",

  // Hreflang is emitted as `<link rel="alternate">` tags in <head>; disable the
  // duplicate `Link` response header the middleware would otherwise add.
  alternateLinks: false,

  pathnames: {
    "/trade-mm2": "/trade-mm2",
    "/": "/",
    "/faq": "/faq",
    "/admin": "/admin",
    "/admin/users": "/admin/users",
    "/admin/trades": "/admin/trades",
    "/admin/system": "/admin/system",
    "/blog": "/blog",
    "/blog/[slug]": "/blog/[slug]",
    "/terms-of-service": "/terms-of-service",
    "/privacy-policy": "/privacy-policy",
    "/refund-policy": "/refund-policy",
    "/affiliate": "/affiliate",
    "/profile": "/profile",
    "/mm2-values": "/mm2-values",
    "/mm2-values/[slug]": "/mm2-values/[slug]",
    "/mm2-trade-checker": "/mm2-trade-checker",
    "/users/[username]": "/users/[username]",
    "/translate-blog": "/translate-blog",
  },
});
