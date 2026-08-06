import { env } from "@app/env";
import { defaultLocale, type Locale, locales } from "@bloxswaps/common";
import type { Document } from "@contentful/rich-text-types";
import * as cma from "./cma";
import {
  richTextCharCount,
  translateBatch,
  translateConstrained,
  translateRichText,
} from "./deepl";
import type {
  CmaEntry,
  CmaEntryFields,
  SourceIssue,
  TargetLocale,
  TranslateResult,
} from "./translate-blog.types";

// DeepL target codes per locale. `ph`/`my` are country-style codes in this app
// but map to DeepL's language codes for Tagalog and Malay.
const TARGET_LANG_MAP: Partial<Record<Exclude<Locale, "en">, string>> = {
  de: "DE",
  es: "ES",
  fr: "FR",
  pl: "PL",
  pt: "PT-PT",
  ru: "RU",
  ar: "AR",
  ro: "RO",
  it: "IT",
  id: "ID",
  nl: "NL",
  ph: "TL",
  my: "MS",
  hi: "HI",
  tr: "TR",
  ko: "KO",
  ja: "JA",
  sv: "SV",
  el: "EL",
  cs: "CS",
};

export const isTranslatableLocale = (locale: Locale): locale is TargetLocale =>
  locale !== defaultLocale && locale in TARGET_LANG_MAP;

const TARGET_LOCALES = locales.filter(isTranslatableLocale);

const resolveTargetLang = (locale: TargetLocale) =>
  TARGET_LANG_MAP[locale] ?? locale.toUpperCase();

type EntryLink = { sys: { id: CmaEntry["sys"]["id"] } };

export const isEntryLink = (value: unknown): value is EntryLink =>
  typeof (value as EntryLink)?.sys?.id === "string";

// Blog/author/category link their locale via a `language` reference to a
// `locale` entry, whose id is `locale-<code>` (see seedLocales). Reading the
// code off the id avoids an extra CMA fetch per entry.
const LOCALE_ENTRY_PREFIX = "locale-";

export const localeCodeOf = (entry: CmaEntry) => {
  const id = entry.fields.language?.["en-US"]?.sys?.id;
  if (!id) return undefined;
  return id.startsWith(LOCALE_ENTRY_PREFIX)
    ? id.slice(LOCALE_ENTRY_PREFIX.length)
    : id;
};

const languageLink = (code: string) => ({
  "en-US": {
    sys: {
      type: "Link",
      linkType: "Entry",
      id: `${LOCALE_ENTRY_PREFIX}${code}`,
    },
  },
});

// Author and category entries are per-locale and linked to each other via
// `alternates`. A translated post should point at the entry matching its own
// locale, falling back to the source link when that locale doesn't exist yet.
async function resolveLocalizedLink(
  link: unknown,
  targetLocale: string,
  cmaToken: string,
): Promise<EntryLink | undefined> {
  if (!isEntryLink(link)) return undefined;
  try {
    const source = await cma.getEntry(link.sys.id, cmaToken);
    if (localeCodeOf(source) === targetLocale) return link;

    for (const alt of source.fields.alternates?.["en-US"] || []) {
      if (!isEntryLink(alt)) continue;
      const entry = await cma.getEntry(alt.sys.id, cmaToken);
      if (localeCodeOf(entry) === targetLocale) return alt;
    }
  } catch {
    /* fall through to the source link */
  }
  return link;
}

function slugify(text: string): string {
  const latinDecomposed = text.normalize("NFD").replace(/[̀-ͯ]/g, "");
  return latinDecomposed
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

// Entry-list display name for a translation — "Adopt Me (NL)". The suffix is
// the uppercased locale code, not the locale's `abbr` (Arabic reads "(AR)").
export const internalNameFor = (base: string, locale: Locale) =>
  `${base} (${locale.toUpperCase()})`;

// ── Per-content-type translation config ─────────────────────────────────
//
// Each content type differs in which fields carry translatable text, which are
// copied verbatim across locales (name, slug, images), how the slug is derived,
// and which linked entries need re-pointing at the locale-matching entry.

interface FieldSpec {
  id: string;
  kind: "text" | "richtext";
  /** Constrain the translation to this length (DeepL is nudged to fit). */
  maxLength?: number;
  /** Optional field only attached when the result falls inside [min, max]. */
  window?: [number, number];
  /** Human label passed to DeepL for context. */
  label: string;
  /** Must always be present + attached (validated on the source). */
  required?: boolean;
}

interface TypeConfig {
  contentType: string;
  /** Source fields that must exist for the entry to be translatable. */
  requiredSource: string[];
  translate: FieldSpec[];
  /** Fields copied unchanged from the source (images, name, jobTitle, …). */
  copy: string[];
  /**
   * Source field that, suffixed with the locale code, becomes `internalName` —
   * the entry-list display field for category/author. Without it those entries
   * show as untitled in Contentful.
   */
  internalNameFrom?: string;
  /** Entry-link fields re-pointed at the locale-matching entry. */
  localizedLinks: string[];
  slug: "fromTitle" | "copy" | "none";
  /** Which translated field drives the slug when slug === "fromTitle". */
  slugFromField?: string;
  /** Dedupe orphaned translations by slug — only safe when slugs are unique. */
  findExistingBySlug: boolean;
  /** Unprefixed path of the entry's public page, for types that have one. */
  livePath?: (slug: string) => string;
}

const CONFIGS: Record<string, TypeConfig> = {
  blog: {
    contentType: "blog",
    requiredSource: ["title", "body", "slug"],
    translate: [
      {
        id: "title",
        kind: "text",
        maxLength: 60,
        label: "blog post title",
        required: true,
      },
      {
        id: "description",
        kind: "text",
        maxLength: 160,
        label: "blog post meta description",
      },
      {
        id: "summary",
        kind: "text",
        maxLength: 500,
        window: [300, 500],
        label: "blog post quick-answer summary",
      },
      { id: "body", kind: "richtext", label: "blog post body", required: true },
    ],
    copy: ["image"],
    localizedLinks: ["author", "category"],
    slug: "fromTitle",
    slugFromField: "title",
    findExistingBySlug: true,
    livePath: (slug) => `/blog/${slug}`,
  },
  category: {
    contentType: "category",
    // Title + slug stay the same across locales; only the prose is translated.
    requiredSource: ["title", "slug", "description"],
    translate: [
      {
        id: "description",
        kind: "text",
        maxLength: 300,
        label: "blog category description",
        required: true,
      },
      {
        id: "seoMetaTitle",
        kind: "text",
        maxLength: 60,
        label: "category SEO meta title",
      },
      {
        id: "seoMetaDescription",
        kind: "text",
        maxLength: 160,
        window: [120, 160],
        label: "category SEO meta description",
      },
    ],
    copy: ["title", "slug", "featuredImage", "featureIcon"],
    internalNameFrom: "title",
    localizedLinks: [],
    slug: "copy",
    findExistingBySlug: false,
    livePath: (slug) => `/blog/category/${slug}`,
  },
  author: {
    contentType: "author",
    requiredSource: ["name"],
    translate: [
      { id: "bio", kind: "text", label: "author bio" },
      {
        id: "seoMetaTitle",
        kind: "text",
        maxLength: 60,
        label: "author SEO meta title",
      },
      {
        id: "seoMetaDescription",
        kind: "text",
        maxLength: 160,
        window: [120, 160],
        label: "author SEO meta description",
      },
    ],
    copy: ["name", "jobTitle", "profileImage", "socialLinks"],
    internalNameFrom: "name",
    localizedLinks: [],
    slug: "none",
    findExistingBySlug: false,
  },
};

export type TranslationConfig = TypeConfig;

export const findConfig = (entry: CmaEntry): TypeConfig | undefined =>
  CONFIGS[entry.sys.contentType?.sys.id ?? ""];

export function configFor(entry: CmaEntry): TypeConfig {
  const config = findConfig(entry);
  if (!config)
    throw new Error(
      `Translation is not supported for content type "${entry.sys.contentType?.sys.id ?? "unknown"}"`,
    );
  return config;
}

const textOf = (fields: CmaEntryFields, id: string) => {
  const value = fields[id]?.["en-US"];
  return typeof value === "string" ? value : "";
};

/**
 * Checks the English source against the constraints the translation run will
 * apply, so an editor sees what will break or be dropped before spending
 * DeepL characters on it.
 */
export function checkSource(entry: CmaEntry): SourceIssue[] {
  const config = configFor(entry);
  const { fields } = entry;
  const issues: SourceIssue[] = [];

  for (const id of config.requiredSource)
    if (!fields[id]?.["en-US"])
      issues.push({
        field: id,
        label: id,
        message: "Required — the translation run will fail without it.",
        blocking: true,
      });

  for (const spec of config.translate) {
    const value = textOf(fields, spec.id);
    if (!value) {
      // Missing required fields are already reported above.
      if (!config.requiredSource.includes(spec.id))
        issues.push({
          field: spec.id,
          label: spec.label,
          message: "Empty — every translation ships without it.",
          blocking: false,
        });
      continue;
    }

    if (spec.window) {
      const [min, max] = spec.window;
      if (value.length < min || value.length > max)
        issues.push({
          field: spec.id,
          label: spec.label,
          message: `${value.length} characters — outside ${min}–${max}. Translations landing outside that range are dropped.`,
          blocking: false,
        });
    } else if (spec.maxLength && value.length > spec.maxLength)
      issues.push({
        field: spec.id,
        label: spec.label,
        message: `${value.length} characters — over the ${spec.maxLength} limit. Translations get shortened to fit.`,
        blocking: false,
      });
  }

  return issues;
}

/** DeepL characters one target locale costs for this entry. */
export function countTranslatableChars(entry: CmaEntry): number {
  const config = configFor(entry);
  return config.translate.reduce((total, spec) => {
    const value = entry.fields[spec.id]?.["en-US"];
    if (spec.kind === "richtext")
      return total + (value ? richTextCharCount(value as Document) : 0);
    return total + (typeof value === "string" ? value.length : 0);
  }, 0);
}

async function translateField(
  spec: FieldSpec,
  fields: CmaEntryFields,
  targetLang: string,
  deeplKey: string,
): Promise<string | Document | undefined> {
  const value = fields[spec.id]?.["en-US"];
  if (value == null || value === "") return undefined;

  if (spec.kind === "richtext")
    return translateRichText(value as Document, targetLang, deeplKey);
  if (spec.maxLength != null)
    return translateConstrained(
      value as string,
      targetLang,
      deeplKey,
      spec.maxLength,
      spec.label,
    );
  const [translated] = await translateBatch(
    [value as string],
    targetLang,
    deeplKey,
  );
  return translated ?? "";
}

export async function translateEntry(
  sourceEntryId: CmaEntry["sys"]["id"],
  targetLocales?: readonly TargetLocale[],
): Promise<TranslateResult> {
  const deeplKey = env.deeplApiKey;
  const cmaToken = env.managementToken;

  // 1. Fetch the source, resolve its config, and validate it's an English entry
  const sourceEntry = await cma.getEntry(sourceEntryId, cmaToken);
  const { fields } = sourceEntry;

  const config = configFor(sourceEntry);

  const sourceLocale = localeCodeOf(sourceEntry);
  if (sourceLocale !== defaultLocale)
    throw new Error(
      `Entry ${sourceEntryId} is not an English ${config.contentType} (locale: ${sourceLocale})`,
    );
  const missing = config.requiredSource.filter((f) => !fields[f]?.["en-US"]);
  if (missing.length)
    throw new Error(
      `Source ${config.contentType} is missing required field(s): ${missing.join(", ")}`,
    );

  // 2. Build existing alternates map (locale -> entryId)
  const existingMap = new Map<string, string>();
  for (const link of fields.alternates?.["en-US"] || []) {
    if (!link?.sys?.id) continue;
    try {
      const altEntry = await cma.getEntry(link.sys.id, cmaToken);
      const altLocale = localeCodeOf(altEntry);
      if (altLocale) existingMap.set(altLocale, link.sys.id);
    } catch {
      /* entry may have been deleted */
    }
  }

  // 3. Translate and upsert for each requested target locale
  const selectedTargets = targetLocales?.length
    ? TARGET_LOCALES.filter((l) => targetLocales.includes(l))
    : TARGET_LOCALES;
  if (!selectedTargets.length)
    throw new Error("No translatable target locales were selected");

  const results: TranslateResult["translated"] = [];
  // Seeded with the locales that already exist so a partial run re-links the
  // full mesh instead of orphaning translations it didn't touch.
  const entryIdByLocale = new Map(existingMap);

  for (const targetLocale of selectedTargets) {
    const targetLang = resolveTargetLang(targetLocale);

    const translated = await Promise.all(
      config.translate.map((spec) =>
        translateField(spec, fields, targetLang, deeplKey),
      ),
    );

    const entryFields: Record<string, Record<string, unknown>> = {
      language: languageLink(targetLocale),
    };

    config.translate.forEach((spec, i) => {
      const value = translated[i];
      if (value === undefined) {
        if (spec.required)
          throw new Error(
            `Translation for required field "${spec.id}" is empty`,
          );
        return;
      }
      // Optional fields with a size window are skipped when out of range, so a
      // too-short/too-long translation never blocks publishing the entry.
      if (spec.window && typeof value === "string") {
        const [min, max] = spec.window;
        if (value.length < min || value.length > max) return;
      }
      entryFields[spec.id] = { "en-US": value };
    });

    for (const id of config.copy) {
      const value = fields[id]?.["en-US"];
      if (value !== undefined) entryFields[id] = { "en-US": value };
    }

    if (config.internalNameFrom) {
      const base = fields[config.internalNameFrom]?.["en-US"];
      if (typeof base === "string")
        entryFields.internalName = {
          "en-US": internalNameFor(base, targetLocale),
        };
    }

    let slug: string | null = null;
    if (config.slug === "fromTitle") {
      slug = slugify(
        (entryFields[config.slugFromField ?? "title"]?.["en-US"] as string) ??
          "",
      );
      entryFields.slug = { "en-US": slug };
    } else if (config.slug === "copy") {
      slug = (fields.slug?.["en-US"] as string) ?? null;
      if (slug != null) entryFields.slug = { "en-US": slug };
    }

    for (const id of config.localizedLinks) {
      const localized = await resolveLocalizedLink(
        fields[id]?.["en-US"],
        targetLocale,
        cmaToken,
      );
      if (localized) entryFields[id] = { "en-US": localized };
    }

    let entryId: CmaEntry["sys"]["id"];
    let created = false;
    const existingId = existingMap.get(targetLocale);

    if (existingId) {
      const existing = await cma.getEntry(existingId, cmaToken);
      entryFields.alternates = existing.fields.alternates || { "en-US": [] };
      const updated = await cma.updateEntry(
        existingId,
        existing.sys.version,
        entryFields,
        cmaToken,
      );
      await cma.publishEntry(existingId, updated.sys.version, cmaToken);
      entryId = existingId;
    } else {
      // Dedupe an orphaned translation by slug — only for types whose slugs are
      // unique per locale (blog). Category/author share a slug across locales.
      const match =
        config.findExistingBySlug && slug
          ? (
              await cma.searchEntries(
                {
                  content_type: config.contentType,
                  "fields.slug": slug,
                  limit: "1",
                },
                cmaToken,
              )
            ).items[0]
          : undefined;

      const existing =
        match &&
        localeCodeOf(match) === targetLocale &&
        (match.fields.alternates?.["en-US"] || []).some(
          (link) => link.sys.id === sourceEntryId,
        )
          ? match
          : undefined;

      if (existing) {
        entryFields.alternates = existing.fields.alternates || { "en-US": [] };
        const updated = await cma.updateEntry(
          existing.sys.id,
          existing.sys.version,
          entryFields,
          cmaToken,
        );
        await cma.publishEntry(existing.sys.id, updated.sys.version, cmaToken);
        entryId = existing.sys.id;
      } else {
        entryFields.alternates = { "en-US": [] };
        const newEntry = await cma.createEntry(
          config.contentType,
          entryFields,
          cmaToken,
        );
        await cma.publishEntry(newEntry.sys.id, newEntry.sys.version, cmaToken);
        entryId = newEntry.sys.id;
        created = true;
      }
    }

    entryIdByLocale.set(targetLocale, entryId);
    results.push({ locale: targetLocale, entryId, slug, created });
  }

  // 4. Link all entries together via the alternates field
  const allEntryIds = [
    ...new Set([
      sourceEntryId,
      ...[...entryIdByLocale.values()].filter((id) => id !== sourceEntryId),
    ]),
  ];

  for (const entryId of allEntryIds) {
    const alternatesLinks = allEntryIds
      .filter((id) => id !== entryId)
      .map((id) => ({ sys: { type: "Link", linkType: "Entry", id } }));

    const entry = await cma.getEntry(entryId, cmaToken);
    const updated = await cma.updateEntry(
      entryId,
      entry.sys.version,
      { ...entry.fields, alternates: { "en-US": alternatesLinks } },
      cmaToken,
    );
    await cma.publishEntry(entryId, updated.sys.version, cmaToken);
  }

  return {
    sourceEntryId,
    contentType: config.contentType,
    translated: results,
  };
}
