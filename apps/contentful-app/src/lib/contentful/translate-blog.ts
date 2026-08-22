import { env } from "@app/env";
import { defaultLocale, type Locale, locales } from "@bloxswaps/common";
import type { Document } from "@contentful/rich-text-types";
import * as cma from "./cma";
import {
  richTextCharCount,
  richTextText,
  translateBatch,
  translateConstrained,
  translateRichText,
} from "./deepl";
import type {
  CmaEntry,
  CmaEntryFields,
  SourceIssue,
  TargetLocale,
  TranslatableField,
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

export type EntryLink = { sys: { id: CmaEntry["sys"]["id"] } };

type ContentTypeId = NonNullable<CmaEntry["sys"]["contentType"]>["sys"]["id"];

export const isEntryLink = (value: unknown): value is EntryLink =>
  typeof (value as EntryLink)?.sys?.id === "string";

/** A link field's entries — single-link (author) and array (tags) fields alike. */
export const asEntryLinks = (value: unknown): EntryLink[] => {
  if (Array.isArray(value)) return value.filter(isEntryLink);
  return isEntryLink(value) ? [value] : [];
};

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

const entryLink = (id: CmaEntry["sys"]["id"]) => ({
  sys: { type: "Link", linkType: "Entry", id },
});

const languageLink = (code: Locale) => ({
  "en-US": entryLink(`${LOCALE_ENTRY_PREFIX}${code}`),
});

/** Fetches entries by id in one request; deleted links just don't come back. */
async function fetchEntries(ids: CmaEntry["sys"]["id"][], cmaToken: string) {
  if (!ids.length) return [];

  const { items } = await cma.searchEntries(
    { "sys.id[in]": ids.join(","), limit: String(ids.length) },
    cmaToken,
  );
  return items;
}

export function fetchAlternates(entry: CmaEntry, cmaToken: string) {
  const ids = (entry.fields.alternates?.["en-US"] || [])
    .map((link) => link?.sys?.id)
    .filter((id): id is CmaEntry["sys"]["id"] => !!id);
  return fetchEntries(ids, cmaToken);
}

// Author, category and tag entries are per-locale and linked to each other via
// `alternates`. A translated post points at the entries matching its own locale.
// The source's links are the same for every target, so this resolves once a run,
// keyed by the id of the entry the source links to.
async function localizedLinksByLocale(
  value: unknown,
  cmaToken: string,
): Promise<Map<CmaEntry["sys"]["id"], Map<string, EntryLink>>> {
  return new Map(
    await Promise.all(
      asEntryLinks(value).map(async (link) => {
        const byLocale = new Map<string, EntryLink>();
        try {
          const entry = await cma.getEntry(link.sys.id, cmaToken);
          for (const alt of await fetchAlternates(entry, cmaToken)) {
            const locale = localeCodeOf(alt);
            if (locale) byLocale.set(locale, entryLink(alt.sys.id));
          }
          // Set last so the linked entry itself wins over an alternate claiming
          // the same locale.
          const sourceLocale = localeCodeOf(entry);
          if (sourceLocale) byLocale.set(sourceLocale, entryLink(entry.sys.id));
        } catch (error) {
          // A deleted entry stays linked in the field — an empty map leaves the
          // caller falling back to the source link.
          if (!(error instanceof cma.CmaError) || error.status !== 404)
            throw error;
        }

        return [link.sys.id, byLocale] as const;
      }),
    ),
  );
}

/**
 * The entry a translation should link for this locale, translating the linked
 * entry into it when it doesn't exist yet — a post whose author, category or
 * tag has no entry for its locale would otherwise carry an English byline,
 * category name and tag labels on a translated page.
 */
async function localizedLink(
  byLocale: Map<string, EntryLink> | undefined,
  link: EntryLink,
  targetLocale: TargetLocale,
): Promise<EntryLink> {
  const existing = byLocale?.get(targetLocale);
  if (existing) return existing;
  // A live entry always maps at least its own locale, so an empty map is the
  // deleted-link case — there's nothing to translate, so the source link stays.
  if (!byLocale?.size) return link;

  const { translated } = await translateEntry(link.sys.id, [targetLocale]);
  const created = translated.find((entry) => entry.locale === targetLocale);
  if (!created)
    throw new Error(
      `Translating linked entry ${link.sys.id} produced no ${targetLocale} entry`,
    );

  const localized = entryLink(created.entryId);
  byLocale.set(targetLocale, localized);
  return localized;
}

const linksMatch = (entry: CmaEntry, expected: CmaEntry["sys"]["id"][]) => {
  const linked = new Set(
    (entry.fields.alternates?.["en-US"] || []).map((link) => link.sys.id),
  );
  return (
    linked.size === expected.length && expected.every((id) => linked.has(id))
  );
};

function slugify(text: string): string {
  const latinDecomposed = text.normalize("NFD").replace(/[̀-ͯ]/g, "");
  return latinDecomposed
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

async function translateSlug(
  englishSlug: NonNullable<CmaEntryFields["slug"]>["en-US"],
  targetLang: string,
  deeplKey: string,
): Promise<NonNullable<CmaEntryFields["slug"]>["en-US"]> {
  const [translated] = await translateBatch(
    [englishSlug.replace(/-/g, " ")],
    targetLang,
    deeplKey,
    "URL slug for a blog post on the BloxSwaps MM2 trading platform. Keep it short. Keep brand terms unchanged: BloxSwaps, MM2, Roblox.",
  );
  return slugify(translated ?? "") || englishSlug;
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
  /** Length the English source should hit, surfaced by `checkSource`. */
  window?: [number, number];
  /**
   * Contentful's accepted size for the field. An optional field is only
   * attached when the translation lands inside it, so a result the CMS would
   * reject never blocks publishing. Defaults to `window`.
   */
  attachRange?: [number, number];
  /** Human label passed to DeepL for context. */
  label: string;
  /** Must always be present + attached (validated on the source). */
  required?: boolean;
}

/**
 * A link field whose entries belong to this entry alone (a post's FAQ items),
 * rather than being shared across posts like author/category/tag. Each one is
 * translated into a per-locale copy owned by the translation.
 */
interface ChildSpec {
  /** Link-array field on the parent holding the owned entries. */
  field: string;
  contentType: ContentTypeId;
  translate: FieldSpec[];
}

interface TypeConfig {
  contentType: ContentTypeId;
  /** Source fields that must exist for the entry to be translatable. */
  requiredSource: string[];
  translate: FieldSpec[];
  /** Link fields whose entries are translated as owned copies alongside this one. */
  children?: ChildSpec[];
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
  /**
   * How a translation gets its slug: translate the English slug, copy it
   * verbatim across locales, or the type has no slug at all.
   */
  slug: "translateSlug" | "copy" | "none";
  /**
   * Field that identifies a translation within its locale, used to adopt one a
   * dead run left unlinked instead of creating a second copy.
   */
  matchOn: "slug" | "internalName";
  /** Unprefixed path of the entry's public page, for types that have one. */
  livePath?: (slug: NonNullable<CmaEntryFields["slug"]>["en-US"]) => string;
}

// Every Latin-script locale lands at 120–160 characters, but ja/ko carry the
// same description in ~two-thirds of them. Holding a translation to the English
// floor dropped the field outright, which costs more SEO than a short one.
const SEO_META_DESCRIPTION_ATTACH: [number, number] = [60, 160];

const CONFIGS: Record<ContentTypeId, TypeConfig> = {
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
        maxLength: 600,
        window: [300, 600],
        // Japanese and Korean carry the same summary in ~two-thirds the
        // characters, so the 300 target is an English rule — holding the
        // translation to it dropped the field on nearly every ja/ko post.
        attachRange: [120, 600],
        label: "blog post quick-answer summary",
      },
      { id: "body", kind: "richtext", label: "blog post body", required: true },
    ],
    children: [
      {
        field: "faq",
        contentType: "faqItem",
        translate: [
          {
            id: "question",
            kind: "text",
            maxLength: 150,
            label: "blog post FAQ question",
            required: true,
          },
          {
            id: "answer",
            kind: "richtext",
            label: "blog post FAQ answer",
            required: true,
          },
        ],
      },
    ],
    copy: ["image"],
    localizedLinks: ["author", "category", "tags"],
    slug: "translateSlug",
    matchOn: "slug",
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
        attachRange: SEO_META_DESCRIPTION_ATTACH,
        label: "category SEO meta description",
      },
    ],
    copy: ["title", "slug", "featuredImage", "featureIcon"],
    internalNameFrom: "title",
    localizedLinks: [],
    slug: "copy",
    matchOn: "slug",
    livePath: (slug) => `/blog/category/${slug}`,
  },
  tag: {
    contentType: "tag",
    // Slug stays the same across locales; only the prose is translated.
    requiredSource: ["title", "slug", "description"],
    translate: [
      {
        id: "title",
        kind: "text",
        maxLength: 50,
        label: "blog tag label",
        required: true,
      },
      {
        id: "description",
        kind: "text",
        maxLength: 300,
        label: "blog tag description",
        required: true,
      },
    ],
    copy: ["slug", "featuredImage"],
    internalNameFrom: "title",
    localizedLinks: [],
    slug: "copy",
    matchOn: "slug",
    livePath: (slug) => `/blog/tag/${slug}`,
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
        attachRange: SEO_META_DESCRIPTION_ATTACH,
        label: "author SEO meta description",
      },
    ],
    copy: ["name", "jobTitle", "profileImage", "socialLinks"],
    internalNameFrom: "name",
    localizedLinks: [],
    slug: "none",
    matchOn: "internalName",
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

/** DeepL characters this field costs — rich text counts only its text nodes. */
const charsOf = (fields: CmaEntryFields, spec: FieldSpec) => {
  const value = fields[spec.id]?.["en-US"];
  if (spec.kind === "richtext")
    return value ? richTextCharCount(value as Document) : 0;
  return typeof value === "string" ? value.length : 0;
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
    const length = charsOf(fields, spec);
    if (!length) {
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

    const range = spec.attachRange ?? spec.window;
    if (range && (length < range[0] || length > range[1]))
      issues.push({
        field: spec.id,
        label: spec.label,
        message: `${length} characters — outside ${range[0]}–${range[1]}. Translations landing outside that range are dropped.`,
        blocking: false,
      });
    else if (
      spec.window &&
      (length < spec.window[0] || length > spec.window[1])
    )
      issues.push({
        field: spec.id,
        label: spec.label,
        message: `${length} characters — outside the ${spec.window[0]}–${spec.window[1]} target.`,
        blocking: false,
      });
    else if (spec.maxLength && length > spec.maxLength)
      issues.push({
        field: spec.id,
        label: spec.label,
        message: `${length} characters — over the ${spec.maxLength} limit. Translations get shortened to fit.`,
        blocking: false,
      });
  }

  return issues;
}

const childLinkIds = (entry: CmaEntry, child: ChildSpec) =>
  asEntryLinks(entry.fields[child.field]?.["en-US"]).map((link) => link.sys.id);

const latestUpdate = (entries: CmaEntry[]) =>
  entries.reduce(
    (max, entry) => (entry.sys.updatedAt > max ? entry.sys.updatedAt : max),
    "",
  );

/** What a run can translate here, and how much text each field holds. */
export async function describeFields(
  entry: CmaEntry,
  cmaToken: string,
): Promise<TranslatableField[]> {
  const config = configFor(entry);
  const fields = config.translate.map<TranslatableField>((spec) => ({
    id: spec.id,
    kind: spec.kind,
    chars: charsOf(entry.fields, spec),
  }));

  const children = await Promise.all(
    (config.children ?? []).map<Promise<TranslatableField>>(async (child) => {
      const items = await fetchEntries(childLinkIds(entry, child), cmaToken);
      return {
        id: child.field,
        kind: "children",
        chars: items.reduce(
          (total, item) =>
            total +
            child.translate.reduce(
              (sum, spec) => sum + charsOf(item.fields, spec),
              0,
            ),
          0,
        ),
        // The children live in their own entries, so a snapshot of the parent
        // can't show their text changing — only when they were last touched.
        updatedAt: latestUpdate(items) || null,
      };
    }),
  );

  return [...fields, ...children];
}

/** The prose a translation was made from, for comparing two versions of a source. */
const fieldText = (fields: CmaEntryFields, spec: FieldSpec) => {
  const value = fields[spec.id]?.["en-US"];
  if (value == null) return "";
  return spec.kind === "richtext"
    ? richTextText(value as Document)
    : String(value);
};

/**
 * Translatable fields whose English wording differs between two versions of a
 * source. Child fields compare their linked ids only — an edit inside one of
 * those entries is caught by `TranslatableField.updatedAt` instead.
 */
export function changedFields(before: CmaEntry, after: CmaEntry): string[] {
  const config = configFor(after);

  const changed = config.translate
    .filter(
      (spec) =>
        fieldText(before.fields, spec) !== fieldText(after.fields, spec),
    )
    .map((spec) => spec.id);

  for (const child of config.children ?? [])
    if (
      childLinkIds(before, child).join() !== childLinkIds(after, child).join()
    )
      changed.push(child.field);

  return changed;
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

/**
 * Translated copies of the entries a source owns, matched to the ones the
 * translation already links by position — so redoing a post's FAQ rewrites the
 * same entries instead of minting a second set. A shorter source list leaves the
 * surplus copies unlinked.
 */
async function translateChildren(
  child: ChildSpec,
  source: CmaEntry,
  existing: CmaEntry | undefined,
  targetLang: string,
  deeplKey: string,
  cmaToken: string,
): Promise<EntryLink[]> {
  const sourceIds = childLinkIds(source, child);
  // A translation linking the English copies — an editor pasted them in, or a
  // run predating this config left them there — must not have them overwritten.
  const reusable = existing
    ? childLinkIds(existing, child).filter((id) => !sourceIds.includes(id))
    : [];

  const links: EntryLink[] = [];
  for (const [index, sourceId] of sourceIds.entries()) {
    const item = await cma.getEntry(sourceId, cmaToken);
    const translated = await Promise.all(
      child.translate.map((spec) =>
        translateField(spec, item.fields, targetLang, deeplKey),
      ),
    );

    const fields: Record<string, Record<string, unknown>> = {};
    child.translate.forEach((spec, i) => {
      const value = translated[i];
      if (value === undefined) {
        if (spec.required)
          throw new Error(
            `Translation for required field "${child.field}.${spec.id}" is empty`,
          );
        return;
      }
      fields[spec.id] = { "en-US": value };
    });

    const reusableId = reusable[index];
    if (reusableId) {
      const twin = await cma.getEntry(reusableId, cmaToken);
      const updated = await cma.updateEntry(
        reusableId,
        twin.sys.version,
        { ...twin.fields, ...fields },
        cmaToken,
      );
      await cma.publishEntry(reusableId, updated.sys.version, cmaToken);
      links.push(entryLink(reusableId));
      continue;
    }

    const created = await cma.createEntry(child.contentType, fields, cmaToken);
    await cma.publishEntry(created.sys.id, created.sys.version, cmaToken);
    links.push(entryLink(created.sys.id));
  }

  return links;
}

/**
 * Writes the translated fields onto a translation that already exists.
 *
 * A slug minted from a title is frozen at its published value: DeepL doesn't
 * return the same wording twice, so re-minting it on a retranslation would move
 * a live URL and 404 every link and search result pointing at the old one.
 */
async function updateTranslation(
  config: TypeConfig,
  existing: CmaEntry,
  entryFields: Record<string, Record<string, unknown>>,
  managedFieldIds: string[],
  cmaToken: string,
): Promise<{
  entryId: CmaEntry["sys"]["id"];
  slug: NonNullable<CmaEntryFields["slug"]>["en-US"] | null;
}> {
  const publishedSlug = existing.fields.slug?.["en-US"];
  if (config.slug === "translateSlug" && publishedSlug)
    entryFields.slug = { "en-US": publishedSlug };

  // The CMA replaces the whole entry on a PUT, so everything this run didn't
  // produce is carried over: fields a partial run left alone, and fields no
  // config manages (faq). The managed ones are dropped first, so a field the
  // source no longer has clears its translation instead of lingering.
  const merged: Record<string, unknown> = { ...existing.fields };
  for (const id of managedFieldIds) delete merged[id];
  Object.assign(merged, entryFields, {
    alternates: existing.fields.alternates || { "en-US": [] },
  });

  const updated = await cma.updateEntry(
    existing.sys.id,
    existing.sys.version,
    merged,
    cmaToken,
  );
  await cma.publishEntry(existing.sys.id, updated.sys.version, cmaToken);

  return {
    entryId: existing.sys.id,
    slug: (merged.slug as CmaEntryFields["slug"])?.["en-US"] ?? null,
  };
}

/**
 * A translation of this source the mesh doesn't know about — a run that died
 * before linking leaves one behind, and creating a second copy would strand it
 * permanently. Both lookups are scoped to the target locale, so types whose slug
 * is copied across locales (tag, category) still resolve to a single entry.
 */
async function findUnlinkedTranslation(
  config: TypeConfig,
  sourceEntryId: CmaEntry["sys"]["id"],
  targetLocale: TargetLocale,
  entryFields: Record<string, Record<string, unknown>>,
  cmaToken: string,
): Promise<CmaEntry | undefined> {
  const localeQuery = {
    content_type: config.contentType,
    "fields.language.sys.id": `${LOCALE_ENTRY_PREFIX}${targetLocale}`,
    limit: "2",
  };

  // An entry already pointing at this source is this locale's translation no
  // matter what it's called. Slugs are minted fresh per run, so editing the
  // English title renames them — matching on slug alone would miss the entry
  // and mint a duplicate that outlives the mesh, still serving the hreflang the
  // mesh no longer returns.
  const linked = await cma.searchEntries(
    {
      ...localeQuery,
      "fields.alternates.sys.id": sourceEntryId,
      order: "-sys.updatedAt",
    },
    cmaToken,
  );
  if (linked.items[0]) return linked.items[0];

  const value = entryFields[config.matchOn]?.["en-US"];
  if (typeof value !== "string") return undefined;

  const { items } = await cma.searchEntries(
    { ...localeQuery, [`fields.${config.matchOn}`]: value },
    cmaToken,
  );

  // A match linked to some other source belongs to that mesh, so leave it.
  return items.find((item) => {
    const links = item.fields.alternates?.["en-US"] || [];
    return !links.length || links.some((link) => link.sys.id === sourceEntryId);
  });
}

// Runs against the same source are queued. Two in flight at once each miss what
// the other wrote — both mint a translation for the locale, and both rewrite the
// same alternates — which ends in duplicate entries and version conflicts. The
// sidebar sends one request per locale and starts the next while one it gave up
// on is still finishing server-side.
const runsBySource = new Map<CmaEntry["sys"]["id"], Promise<void>>();

export function translateEntry(
  sourceEntryId: CmaEntry["sys"]["id"],
  targetLocales?: readonly TargetLocale[],
  fieldIds?: readonly string[],
): Promise<TranslateResult> {
  const previous = runsBySource.get(sourceEntryId) ?? Promise.resolve();
  const run = previous.then(() =>
    runTranslation(sourceEntryId, targetLocales, fieldIds),
  );

  // The queue must survive a failed run, and drop the source once it's the tail.
  const chain: Promise<void> = run.then(
    () => undefined,
    () => undefined,
  );
  runsBySource.set(sourceEntryId, chain);
  void chain.then(() => {
    if (runsBySource.get(sourceEntryId) === chain)
      runsBySource.delete(sourceEntryId);
  });

  return run;
}

async function runTranslation(
  sourceEntryId: CmaEntry["sys"]["id"],
  targetLocales?: readonly TargetLocale[],
  fieldIds?: readonly string[],
): Promise<TranslateResult> {
  const deeplKey = env.deeplApiKey;
  const cmaToken = env.managementToken;

  // 1. Read the mesh inside the queue — a run that just finished may have added
  //    the very locales this one is about to translate — and validate the
  //    source is an English entry
  const sourceEntry = await cma.getEntry(sourceEntryId, cmaToken);
  const alternates = await fetchAlternates(sourceEntry, cmaToken);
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

  // 2. Index the mesh (locale -> entryId)
  const existingMap = new Map<string, CmaEntry["sys"]["id"]>();
  const meshEntries = new Map<CmaEntry["sys"]["id"], CmaEntry>([
    [sourceEntryId, sourceEntry],
  ]);
  for (const alt of alternates) {
    meshEntries.set(alt.sys.id, alt);
    const altLocale = localeCodeOf(alt);
    if (altLocale) existingMap.set(altLocale, alt.sys.id);
  }

  // 3. Translate and upsert for each requested target locale
  const selectedTargets = targetLocales?.length
    ? TARGET_LOCALES.filter((l) => targetLocales.includes(l))
    : TARGET_LOCALES;
  if (!selectedTargets.length)
    throw new Error("No translatable target locales were selected");

  // A partial run redoes only these fields and leaves the rest of the existing
  // translation alone. A locale with no translation yet is always done in full —
  // a new entry built from a subset would be missing its required fields.
  const allChildren = config.children ?? [];
  const scopedSpecs = fieldIds?.length
    ? config.translate.filter((spec) => fieldIds.includes(spec.id))
    : config.translate;
  const scopedChildren = fieldIds?.length
    ? allChildren.filter((child) => fieldIds.includes(child.field))
    : allChildren;
  // Naming a link field is a way to re-point it on its own, without spending a
  // translation on the post: it's how the panel repairs a translation whose tags
  // or category were added to English after it was written.
  const scopedLinks = fieldIds?.length
    ? config.localizedLinks.filter((id) => fieldIds.includes(id))
    : config.localizedLinks;
  if (!scopedSpecs.length && !scopedChildren.length && !scopedLinks.length)
    throw new Error("No translatable fields were selected");

  // A locale being created still gets every link, so only skip the lookups when
  // every target already exists.
  const neededLinks = selectedTargets.every((l) => existingMap.has(l))
    ? scopedLinks
    : config.localizedLinks;

  const linkedByField = new Map<
    string,
    Map<CmaEntry["sys"]["id"], Map<string, EntryLink>>
  >();
  for (const id of neededLinks)
    linkedByField.set(
      id,
      await localizedLinksByLocale(fields[id]?.["en-US"], cmaToken),
    );

  const results: TranslateResult["translated"] = [];
  // Seeded with the locales that already exist so a partial run re-links the
  // full mesh instead of orphaning translations it didn't touch.
  const entryIdByLocale = new Map(existingMap);

  for (const targetLocale of selectedTargets) {
    const targetLang = resolveTargetLang(targetLocale);
    const existingId = existingMap.get(targetLocale);
    const specs = existingId ? scopedSpecs : config.translate;
    const children = existingId ? scopedChildren : allChildren;
    const links = existingId ? scopedLinks : config.localizedLinks;

    const translated = await Promise.all(
      specs.map((spec) => translateField(spec, fields, targetLang, deeplKey)),
    );

    const entryFields: Record<string, Record<string, unknown>> = {
      language: languageLink(targetLocale),
    };

    specs.forEach((spec, i) => {
      const value = translated[i];
      if (value === undefined) {
        if (spec.required)
          throw new Error(
            `Translation for required field "${spec.id}" is empty`,
          );
        return;
      }
      // Optional fields are skipped when the result falls outside what the CMS
      // accepts, so a too-short/too-long translation never blocks publishing.
      const range = spec.attachRange ?? spec.window;
      if (range && typeof value === "string") {
        const [min, max] = range;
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

    // Only a translation that doesn't exist yet needs a slug minted — an
    // existing one keeps what it published (see updateTranslation), so skip the
    // DeepL call for it entirely.
    let slug: NonNullable<CmaEntryFields["slug"]>["en-US"] | null = null;
    const englishSlug = fields.slug?.["en-US"];
    if (config.slug === "translateSlug" && !existingId && englishSlug) {
      slug = await translateSlug(englishSlug, targetLang, deeplKey);
      entryFields.slug = { "en-US": slug };
    } else if (config.slug === "copy" && englishSlug) {
      slug = englishSlug;
      entryFields.slug = { "en-US": slug };
    }

    for (const id of links) {
      const value = fields[id]?.["en-US"];
      const localized = (link: EntryLink) =>
        localizedLink(
          linkedByField.get(id)?.get(link.sys.id),
          link,
          targetLocale,
        );

      // An array field is always written, so clearing every tag on the source
      // clears it on the translations too.
      if (Array.isArray(value)) {
        entryFields[id] = {
          "en-US": await Promise.all(asEntryLinks(value).map(localized)),
        };
        continue;
      }
      if (isEntryLink(value))
        entryFields[id] = { "en-US": await localized(value) };
    }

    // Resolved before the children run so they can be matched against the copies
    // this translation already owns. `findUnlinkedTranslation` reads the slug
    // minted above, so it can't move any earlier.
    const existing = existingId
      ? await cma.getEntry(existingId, cmaToken)
      : await findUnlinkedTranslation(
          config,
          sourceEntryId,
          targetLocale,
          entryFields,
          cmaToken,
        );

    for (const child of children)
      entryFields[child.field] = {
        "en-US": await translateChildren(
          child,
          sourceEntry,
          existing,
          targetLang,
          deeplKey,
          cmaToken,
        ),
      };

    let entryId: CmaEntry["sys"]["id"];
    let created = false;
    const managedFieldIds = specs.map((spec) => spec.id);

    if (existing) {
      ({ entryId, slug } = await updateTranslation(
        config,
        existing,
        entryFields,
        managedFieldIds,
        cmaToken,
      ));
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

    entryIdByLocale.set(targetLocale, entryId);
    results.push({ locale: targetLocale, entryId, slug, created });
  }

  // 4. Link all entries together via the alternates field. This is three CMA
  //    calls per entry in the mesh, so entries already pointing at the right
  //    set are skipped — redoing an existing locale writes nothing here.
  const allEntryIds = [
    ...new Set([sourceEntryId, ...entryIdByLocale.values()]),
  ];

  for (const entryId of allEntryIds) {
    const expected = allEntryIds.filter((id) => id !== entryId);
    const known = meshEntries.get(entryId);
    if (known && linksMatch(known, expected)) continue;

    const entry = await cma.getEntry(entryId, cmaToken);
    const updated = await cma.updateEntry(
      entryId,
      entry.sys.version,
      { ...entry.fields, alternates: { "en-US": expected.map(entryLink) } },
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
