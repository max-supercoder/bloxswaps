import { env } from "@app/env";
import { defaultLocale, localePath, locales } from "@bloxswaps/common";
import * as cma from "./cma";
import { getUsage } from "./deepl";
import {
  checkSource,
  configFor,
  countTranslatableChars,
  findConfig,
  isEntryLink,
  isTranslatableLocale,
  localeCodeOf,
} from "./translate-blog";
import type {
  BlogTranslationStatus,
  CmaEntry,
  DeeplUsage,
  LocaleStatus,
  PublishState,
  RelatedCoverage,
} from "./translate-blog.types";

const localeOf = (entry: CmaEntry) => localeCodeOf(entry);
const slugOf = (entry: CmaEntry) => entry.fields.slug?.["en-US"] ?? null;

// Contentful bumps version once on publish, so a published entry sits exactly
// one version above its published one; anything higher is an unpublished edit.
const publishStateOf = (entry: CmaEntry): PublishState => {
  if (entry.sys.publishedVersion == null) return "draft";
  return entry.sys.version > entry.sys.publishedVersion + 1
    ? "changed"
    : "published";
};

/** Fetches an entry's alternates in one request; deleted links just don't come back. */
async function fetchAlternates(entry: CmaEntry, cmaToken: string) {
  const ids = (entry.fields.alternates?.["en-US"] || [])
    .map((link) => link?.sys?.id)
    .filter((id): id is CmaEntry["sys"]["id"] => !!id);
  if (!ids.length) return [];

  const { items } = await cma.searchEntries(
    { "sys.id[in]": ids.join(","), limit: String(ids.length) },
    cmaToken,
  );
  return items;
}

/**
 * Walks to the English source entry and returns it with its alternates. The
 * sidebar may be open on a translation, and everything downstream — translating,
 * revalidating, the status panel — works off the English source.
 */
export async function resolveSourceMesh(
  current: CmaEntry,
  cmaToken: string,
): Promise<{ source: CmaEntry; alternates: CmaEntry[] }> {
  const currentLocale = localeOf(current);
  if (!currentLocale)
    throw new Error(`Entry ${current.sys.id} has no Language set`);

  const alternates = await fetchAlternates(current, cmaToken);
  if (currentLocale === defaultLocale) return { source: current, alternates };

  const source = alternates.find((alt) => localeOf(alt) === defaultLocale);
  if (!source)
    throw new Error(
      `Entry ${current.sys.id} (${currentLocale}) has no English source in its alternates`,
    );
  return { source, alternates: await fetchAlternates(source, cmaToken) };
}

/**
 * The per-locale translation state, source health and cost estimates the
 * sidebar renders, for any entry in the alternates mesh.
 */
export async function getBlogTranslationStatus(
  entryId: CmaEntry["sys"]["id"],
): Promise<BlogTranslationStatus> {
  const cmaToken = env.managementToken;
  const current = await cma.getEntry(entryId, cmaToken);

  const currentLocale = localeOf(current);
  if (!currentLocale)
    return notReady(
      entryId,
      "Set a Language for this entry to enable translation.",
    );
  if (!findConfig(current))
    return notReady(
      entryId,
      "Translation isn't supported for this content type.",
    );

  const { source, alternates } = await resolveSourceMesh(current, cmaToken);

  const config = configFor(source);
  const byLocale = new Map<string, CmaEntry>([[defaultLocale, source]]);
  for (const alt of alternates) {
    const altLocale = localeOf(alt);
    if (altLocale) byLocale.set(altLocale, alt);
  }

  const sourceUpdatedAt = Date.parse(source.sys.updatedAt);
  const statuses = locales.map<LocaleStatus>((locale) => {
    const entry = byLocale.get(locale);
    const slug = entry ? slugOf(entry) : null;
    const livePath = config.livePath;

    return {
      locale,
      entryId: entry?.sys.id ?? null,
      slug,
      url:
        slug && livePath
          ? `${env.siteUrl}${localePath(locale, livePath(slug))}`
          : null,
      isSource: locale === defaultLocale,
      translatable: locale === defaultLocale || isTranslatableLocale(locale),
      publishState: entry ? publishStateOf(entry) : null,
      updatedAt: entry?.sys.updatedAt ?? null,
      stale:
        !!entry &&
        locale !== defaultLocale &&
        sourceUpdatedAt > Date.parse(entry.sys.updatedAt),
    };
  });

  const [related, usage] = await Promise.all([
    relatedCoverage(source, cmaToken),
    deeplUsage(),
  ]);

  return {
    sourceEntryId: source.sys.id,
    currentEntryId: entryId,
    currentLocale,
    contentType: config.contentType,
    statuses,
    issues: checkSource(source),
    charsPerLocale: countTranslatableChars(source),
    usage,
    related,
  };
}

/**
 * Locale coverage of the entries the source links to. A translated post whose
 * author has no entry for that locale falls back to the English author, so a
 * gap here shows as an English byline on a translated page.
 */
async function relatedCoverage(
  source: CmaEntry,
  cmaToken: string,
): Promise<RelatedCoverage[]> {
  const coverage = await Promise.all(
    configFor(source).localizedLinks.map((field) =>
      linkCoverage(field, source.fields[field]?.["en-US"], cmaToken),
    ),
  );
  return coverage.filter((entry): entry is RelatedCoverage => entry !== null);
}

async function linkCoverage(
  field: string,
  link: unknown,
  cmaToken: string,
): Promise<RelatedCoverage | null> {
  if (!isEntryLink(link)) return null;

  const entry = await cma.getEntry(link.sys.id, cmaToken);
  const config = findConfig(entry);
  if (!config) return null;

  const covered = new Set<string>([defaultLocale]);
  for (const alt of await fetchAlternates(entry, cmaToken)) {
    const altLocale = localeOf(alt);
    if (altLocale) covered.add(altLocale);
  }

  const titleField = config.internalNameFrom;
  const title = titleField ? entry.fields[titleField]?.["en-US"] : null;
  const translatable = locales.filter(isTranslatableLocale);

  return {
    field,
    entryId: entry.sys.id,
    title: typeof title === "string" ? title : config.contentType,
    translatedCount: translatable.filter((locale) => covered.has(locale))
      .length,
    missingLocales: translatable.filter((locale) => !covered.has(locale)),
  };
}

// Usage is informational — a DeepL outage shouldn't take the panel down with it.
async function deeplUsage(): Promise<DeeplUsage | null> {
  try {
    return await getUsage(env.deeplApiKey);
  } catch {
    return null;
  }
}

const notReady = (
  entryId: CmaEntry["sys"]["id"],
  message: string,
): BlogTranslationStatus => ({
  sourceEntryId: entryId,
  currentEntryId: entryId,
  currentLocale: "",
  contentType: "",
  statuses: [],
  issues: [],
  charsPerLocale: 0,
  usage: null,
  related: [],
  notReady: message,
});
