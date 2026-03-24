import type { routing } from "./routing";

export type Locale = (typeof routing.locales)[number];
// => "en" | "es" | "fr" | "de" | "pt" | "ru" | "pl" | "ar"
