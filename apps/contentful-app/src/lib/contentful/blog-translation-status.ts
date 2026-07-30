import { defaultLocale, locales } from "@bloxswaps/common";
import * as cma from "./cma";
import { isTranslatableLocale, localeCodeOf } from "./translate-blog";
import type {
  BlogTranslationStatus,
  CmaEntry,
  LocaleStatus,
} from "./translate-blog.types";

const localeOf = (entry: CmaEntry) => localeCodeOf(entry);
const slugOf = (entry: CmaEntry) => entry.fields.slug?.["en-US"] ?? null;

/**
 * Resolves the English source entry and the per-locale translation state for a
 * blog entry, given any entry in the alternates mesh.
 */
export async function getBlogTranslationStatus(
  entryId: CmaEntry["sys"]["id"],
  cmaToken: string,
): Promise<BlogTranslationStatus> {
  const current = await cma.getEntry(entryId, cmaToken);
  const currentLocale = localeOf(current);
  if (!currentLocale)
    return {
      sourceEntryId: entryId,
      currentEntryId: entryId,
      currentLocale: "",
      statuses: [],
      notReady: "Set a Language for this entry to enable translation.",
    };

  // The sidebar may be open on a translation; walk to the English source first.
  let source = current;
  if (currentLocale !== defaultLocale) {
    const englishLink = await findAlternate(current, defaultLocale, cmaToken);
    if (!englishLink)
      throw new Error(
        `Entry ${entryId} (${currentLocale}) has no English source in its alternates`,
      );
    source = englishLink;
  }

  const byLocale = new Map<string, CmaEntry>([[defaultLocale, source]]);
  for (const link of source.fields.alternates?.["en-US"] || []) {
    if (!link?.sys?.id) continue;
    try {
      const alt = await cma.getEntry(link.sys.id, cmaToken);
      const altLocale = localeOf(alt);
      if (altLocale) byLocale.set(altLocale, alt);
    } catch {
      /* alternate may have been deleted */
    }
  }

  const statuses = locales.map<LocaleStatus>((locale) => {
    const entry = byLocale.get(locale);
    return {
      locale,
      entryId: entry?.sys.id ?? null,
      slug: entry ? slugOf(entry) : null,
      isSource: locale === defaultLocale,
      translatable: locale === defaultLocale || isTranslatableLocale(locale),
    };
  });

  return {
    sourceEntryId: source.sys.id,
    currentEntryId: entryId,
    currentLocale,
    statuses,
  };
}

async function findAlternate(
  entry: CmaEntry,
  locale: string,
  cmaToken: string,
): Promise<CmaEntry | null> {
  for (const link of entry.fields.alternates?.["en-US"] || []) {
    if (!link?.sys?.id) continue;
    try {
      const alt = await cma.getEntry(link.sys.id, cmaToken);
      if (localeOf(alt) === locale) return alt;
    } catch {
      /* alternate may have been deleted */
    }
  }
  return null;
}
