import { defaultLocale, locales } from "@web/data/i18n-shared.config";
import type { Locale } from "@web/src/i18n/utils";
import { env } from "../../../env.mts";
import * as cma from "./cma";
import {
  translateBatch,
  translateConstrained,
  translateRichText,
} from "./deepl";
import type { TargetLocale, TranslateResult } from "./translate-blog.types";

// DeepL target codes per locale. Locales DeepL can't translate (e.g. Filipino,
// Malay) are intentionally absent and skipped during blog auto-translation.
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
};

const TARGET_LOCALES = locales.filter(
  (l): l is TargetLocale => l !== defaultLocale && l in TARGET_LANG_MAP,
);

const resolveTargetLang = (locale: string) =>
  TARGET_LANG_MAP[locale as TargetLocale] ?? locale.toUpperCase();

type EntryLink = { sys: { id: string } };

const isEntryLink = (value: unknown): value is EntryLink =>
  typeof (value as EntryLink)?.sys?.id === "string";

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
    if (source.fields.locale?.["en-US"] === targetLocale) return link;

    for (const alt of source.fields.alternates?.["en-US"] || []) {
      if (!isEntryLink(alt)) continue;
      const entry = await cma.getEntry(alt.sys.id, cmaToken);
      if (entry.fields.locale?.["en-US"] === targetLocale) return alt;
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
  sourceEntryId: string,
): Promise<TranslateResult> {
  const deeplKey = env.DEEPL_API_KEY;
  const cmaToken = env.CONTENTFUL_MANAGEMENT_TOKEN;
  if (!deeplKey) throw new Error("DEEPL_API_KEY is not configured");
  if (!cmaToken)
    throw new Error("CONTENTFUL_MANAGEMENT_TOKEN is not configured");

  // 1. Fetch and validate the source English entry
  const sourceEntry = await cma.getEntry(sourceEntryId, cmaToken);
  const { fields } = sourceEntry;

  if (fields.locale?.["en-US"] !== defaultLocale)
    throw new Error(
      `Entry ${sourceEntryId} is not an English blog (locale: ${fields.locale?.["en-US"]})`,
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
      const altLocale = altEntry.fields.locale?.["en-US"];
      if (altLocale) existingMap.set(altLocale, link.sys.id);
    } catch {
      /* entry may have been deleted */
    }
  }

  // 3. Translate and upsert for each target locale
  const results: TranslateResult["translated"] = [];
  const allEntryIds = [sourceEntryId];

  for (const targetLocale of TARGET_LOCALES) {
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
        ? translateBatch(
            [sourceSummary],
            targetLang,
            deeplKey,
            "blog post quick-answer summary",
          ).then(([s]) => s ?? "")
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
      locale: { "en-US": targetLocale },
      body: { "en-US": translatedBody },
      ...(translatedDescription
        ? { description: { "en-US": translatedDescription } }
        : {}),
      ...(translatedSummary ? { summary: { "en-US": translatedSummary } } : {}),
      ...(fields.image?.["en-US"]
        ? { image: { "en-US": fields.image["en-US"] } }
        : {}),
      ...(localizedAuthor ? { author: { "en-US": localizedAuthor } } : {}),
      ...(localizedCategory
        ? { category: { "en-US": localizedCategory } }
        : {}),
    };

    let entryId: string;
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
      const existing = searchResult.items[0];

      if (searchResult.total > 0 && existing) {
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

    allEntryIds.push(entryId);
    results.push({
      locale: targetLocale,
      entryId,
      slug: translatedSlug,
      created,
    });
  }

  // 4. Link all entries together via the alternates field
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
