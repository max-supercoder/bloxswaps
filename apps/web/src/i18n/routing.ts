import { defaultLocale, locales } from "@web/data/i18n-shared.config";
import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  // A list of all locales that are supported
  locales: locales,

  // Used when no locale matches
  defaultLocale: defaultLocale,
  localePrefix: "as-needed",
  alternateLinks: false, // https://next-intl.dev/docs/routing/configuration#alternate-links
  pathnames: {
    "/trade-mm2": "/trade-mm2",
    "/": "/",
    "/faq": "/faq",
    "/free-mm2-items": "/free-mm2-items",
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
    "/mm2-trading-servers": "/mm2-trading-servers",
    "/mm2-trading-servers-preview": "/mm2-trading-servers-preview",
    "/translate-blog": "/translate-blog",
    "/users/[username]": "/users/[username]",
  },
});
