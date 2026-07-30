import type { Locale } from "@bloxswaps/common";
import type { Document } from "@contentful/rich-text-types";

export type TargetLocale = Exclude<Locale, "en">;

export interface TranslateResult {
  sourceEntryId: CmaEntry["sys"]["id"];
  /** The content type that was translated (blog | category | author). */
  contentType: string;
  translated: Array<{
    locale: TargetLocale;
    entryId: CmaEntry["sys"]["id"];
    // null for content types without a slug (e.g. author).
    slug: NonNullable<CmaEntryFields["slug"]>["en-US"] | null;
    created: boolean;
  }>;
}

export interface CmaEntryFields {
  title?: { "en-US": string };
  description?: { "en-US": string };
  summary?: { "en-US": string };
  slug?: { "en-US": string };
  // Reference to a `locale` entry; its id is `locale-<code>`.
  language?: { "en-US": { sys: { id: CmaEntry["sys"]["id"] } } };
  body?: { "en-US": Document };
  image?: { "en-US": unknown };
  author?: { "en-US": unknown };
  category?: { "en-US": unknown };
  alternates?: {
    "en-US": Array<{
      sys: { type: string; linkType: string; id: CmaEntry["sys"]["id"] };
    }>;
  };
  // The translation engine is content-type-aware and reads/writes fields
  // (name, bio, seoMetaTitle, featuredImage, …) by id per its config.
  [key: string]: { "en-US"?: unknown } | undefined;
}

export interface CmaEntry {
  sys: {
    id: string;
    version: number;
    contentType?: { sys: { id: string } };
  };
  fields: CmaEntryFields;
}

export interface LocaleStatus {
  locale: Locale;
  entryId: CmaEntry["sys"]["id"] | null;
  slug: NonNullable<CmaEntryFields["slug"]>["en-US"] | null;
  /** True when this is the English entry everything else is translated from. */
  isSource: boolean;
  /** False when DeepL has no target language for this locale. */
  translatable: boolean;
}

export interface BlogTranslationStatus {
  /** The English entry — translations always run from this, never from a translation. */
  sourceEntryId: CmaEntry["sys"]["id"];
  /** The entry the sidebar was opened on. */
  currentEntryId: CmaEntry["sys"]["id"];
  currentLocale: string;
  statuses: LocaleStatus[];
  notReady?: string;
}
