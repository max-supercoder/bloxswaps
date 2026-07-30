import { env } from "@app/env";
import { defaultLocale, type Locale, locales } from "@bloxswaps/common";
import * as cma from "./cma";
import { translateConstrained, translateRichText } from "./deepl";
import type {
  CmaEntry,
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
};

export const isTranslatableLocale = (locale: Locale): locale is TargetLocale =>
  locale !== defaultLocale && locale in TARGET_LANG_MAP;

const TARGET_LOCALES = locales.filter(isTranslatableLocale);

const SUMMARY_MIN_LENGTH = 300;
const SUMMARY_MAX_LENGTH = 500;

const resolveTargetLang = (locale: TargetLocale) =>
  TARGET_LANG_MAP[locale] ?? locale.toUpperCase();

type EntryLink = { sys: { id: CmaEntry["sys"]["id"] } };

const isEntryLink = (value: unknown): value is EntryLink =>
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
  const latinDecomposed = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return latinDecomposed
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

export async function translateBlogEntry(
  sourceEntryId: CmaEntry["sys"]["id"],
  targetLocales?: readonly TargetLocale[],
): Promise<TranslateResult> {
  const deeplKey = env.deeplApiKey;
  const cmaToken = env.managementToken;

  // 1. Fetch and validate the source English entry
  const sourceEntry = await cma.getEntry(sourceEntryId, cmaToken);
  const { fields } = sourceEntry;

  const sourceLocale = localeCodeOf(sourceEntry);
  if (sourceLocale !== defaultLocale)
    throw new Error(
      `Entry ${sourceEntryId} is not an English blog (locale: ${sourceLocale})`,
    );
  if (
    !fields.title?.["en-US"] ||
    !fields.body?.["en-US"] ||
    !fields.slug?.["en-US"]
  )
    throw new Error("Source entry is missing title, body, or slug");

  const sourceTitle = fields.title["en-US"];
  const sourceDescription = fields.description?.["en-US"];
  const sourceSummary = fields.summary?.["en-US"];
  const sourceBody = fields.body["en-US"];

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

    const [
      translatedTitle,
      translatedDescription,
      translatedSummary,
      translatedBody,
    ] = await Promise.all([
      translateConstrained(
        sourceTitle,
        targetLang,
        deeplKey,
        60,
        "blog post title",
      ),
      sourceDescription
        ? translateConstrained(
            sourceDescription,
            targetLang,
            deeplKey,
            160,
            "blog post meta description",
          )
        : Promise.resolve(""),
      sourceSummary
        ? translateConstrained(
            sourceSummary,
            targetLang,
            deeplKey,
            SUMMARY_MAX_LENGTH,
            "blog post quick-answer summary",
          )
        : Promise.resolve(""),
      translateRichText(sourceBody, targetLang, deeplKey),
    ]);

    const translatedSlug = slugify(translatedTitle);

    const [localizedAuthor, localizedCategory] = await Promise.all([
      resolveLocalizedLink(fields.author?.["en-US"], targetLocale, cmaToken),
      resolveLocalizedLink(fields.category?.["en-US"], targetLocale, cmaToken),
    ]);

    const entryFields: Record<string, Record<string, unknown>> = {
      title: { "en-US": translatedTitle },
      slug: { "en-US": translatedSlug },
      language: languageLink(targetLocale),
      body: { "en-US": translatedBody },
      ...(translatedDescription
        ? { description: { "en-US": translatedDescription } }
        : {}),
      // Only attach the summary when the translation lands inside the field's
      // size window; otherwise skip the optional field to keep the entry valid.
      ...(translatedSummary.length >= SUMMARY_MIN_LENGTH &&
      translatedSummary.length <= SUMMARY_MAX_LENGTH
        ? { summary: { "en-US": translatedSummary } }
        : {}),
      ...(fields.image?.["en-US"]
        ? { image: { "en-US": fields.image["en-US"] } }
        : {}),
      ...(localizedAuthor ? { author: { "en-US": localizedAuthor } } : {}),
      ...(localizedCategory
        ? { category: { "en-US": localizedCategory } }
        : {}),
    };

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
      const searchResult = await cma.searchEntries(
        { content_type: "blog", "fields.slug": translatedSlug, limit: "1" },
        cmaToken,
      );
      const match = searchResult.items[0];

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
        const newEntry = await cma.createEntry("blog", entryFields, cmaToken);
        await cma.publishEntry(newEntry.sys.id, newEntry.sys.version, cmaToken);
        entryId = newEntry.sys.id;
        created = true;
      }
    }

    entryIdByLocale.set(targetLocale, entryId);
    results.push({
      locale: targetLocale,
      entryId,
      slug: translatedSlug,
      created,
    });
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

  return { sourceEntryId, translated: results };
}
