import type { Locale } from "../i18n/request";
type RawMessages = typeof import("../../messages/en.json");
export type Messages = RawMessages extends { default: infer T }
  ? T
  : RawMessages;

// Inform use-intl (basis for next-intl typing) about Messages & Locale
declare module "use-intl" {
  interface AppConfig {
    Messages: Messages;
    Locale: Locale;
  }
}

// Optional: Align next-intl's IntlMessages for helper types
declare module "next-intl" {
  interface IntlMessages extends Messages {}
}

declare global {
  interface GetRequestConfigParams {
    requestLocale: Promise<Locale>;
  }
}

// Keep routing config types in sync
declare module "next-intl/routing" {
  interface RoutingConfig {
    locales: Locale[];
    defaultLocale: Locale;
  }
}
