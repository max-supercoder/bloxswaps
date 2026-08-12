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
    updatedAt: string;
    // Absent while the entry has never been published.
    publishedVersion?: number;
    contentType?: { sys: { id: string } };
  };
  fields: CmaEntryFields;
}

/** Contentful's three entry states, derived from version vs publishedVersion. */
export type PublishState = "draft" | "changed" | "published";

export interface SourceIssue {
  field: string;
  label: string;
  message: string;
  /** Blocking issues abort the run; warnings only drop a field from translations. */
  blocking: boolean;
}

/** Locale coverage of an entry the source links to (author, category). */
export interface RelatedCoverage {
  /** The link field on the source entry — "author" | "category". */
  field: string;
  entryId: CmaEntry["sys"]["id"];
  title: string;
  translatedCount: number;
  missingLocales: TargetLocale[];
}

export interface DeeplUsage {
  characterCount: number;
  characterLimit: number;
}

/** A field the run can translate, with how much text it holds. */
export interface TranslatableField {
  id: string;
  /** `children` is a link field whose entries are translated as owned copies (faq). */
  kind: "text" | "richtext" | "children";
  chars: number;
  /** `children` only: when the linked entries were last edited. */
  updatedAt?: CmaEntry["sys"]["updatedAt"] | null;
}

export interface LocaleStatus {
  locale: Locale;
  entryId: CmaEntry["sys"]["id"] | null;
  slug: NonNullable<CmaEntryFields["slug"]>["en-US"] | null;
  /** Live page URL — null when the locale has no entry, or has no public page. */
  url: string | null;
  /** True when this is the English entry everything else is translated from. */
  isSource: boolean;
  /** False when DeepL has no target language for this locale. */
  translatable: boolean;
  publishState: PublishState | null;
  updatedAt: CmaEntry["sys"]["updatedAt"] | null;
  /** True when the English source was edited after this translation was written. */
  stale: boolean;
  /**
   * Translatable fields whose English wording changed since this translation
   * was written, read from the source's published versions. Empty means the
   * edit touched nothing worth retranslating; `null` means no published version
   * reaches back far enough to tell.
   */
  drift: string[] | null;
}

export interface BlogTranslationStatus {
  /** The English entry — translations always run from this, never from a translation. */
  sourceEntryId: CmaEntry["sys"]["id"];
  /** The entry the sidebar was opened on. */
  currentEntryId: CmaEntry["sys"]["id"];
  currentLocale: string;
  contentType: string;
  statuses: LocaleStatus[];
  /** Problems with the English source, checked before a run is worth starting. */
  issues: SourceIssue[];
  /** What a run can cover, per field, so the panel can scope and price it. */
  translatableFields: TranslatableField[];
  usage: DeeplUsage | null;
  related: RelatedCoverage[];
  notReady?: string;
}
