import type { Document } from "@contentful/rich-text-types";
import type { Locale } from "@web/src/i18n/utils";

export type TargetLocale = Exclude<Locale, "en">;

export interface TranslateResult {
  sourceEntryId: string;
  translated: Array<{
    locale: TargetLocale;
    entryId: string;
    slug: string;
    created: boolean;
  }>;
}

export interface CmaEntryFields {
  title?: { "en-US": string };
  description?: { "en-US": string };
  summary?: { "en-US": string };
  slug?: { "en-US": string };
  locale?: { "en-US": string };
  body?: { "en-US": Document };
  image?: { "en-US": unknown };
  author?: { "en-US": unknown };
  category?: { "en-US": unknown };
  alternates?: {
    "en-US": Array<{ sys: { type: string; linkType: string; id: string } }>;
  };
}

export interface CmaEntry {
  sys: {
    id: string;
    version: number;
  };
  fields: CmaEntryFields;
}
