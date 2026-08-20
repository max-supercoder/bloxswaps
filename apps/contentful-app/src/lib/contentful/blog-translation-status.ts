import { env } from "@app/env";
import { defaultLocale, localePath, locales } from "@bloxswaps/common";
import * as cma from "./cma";
import { getUsage } from "./deepl";
import {
  asEntryLinks,
  changedFields,
  checkSource,
  configFor,
  describeFields,
  type EntryLink,
  fetchAlternates,
  findConfig,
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
  TranslatableField,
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

  const [related, usage, translatableFields] = await Promise.all([
    relatedCoverage(source, cmaToken),
    deeplUsage(),
    describeFields(source, cmaToken),
  ]);

  const sourceUpdatedAt = Date.parse(source.sys.updatedAt);
  const staleEntries = [...byLocale].filter(
    ([locale, entry]) =>
      locale !== defaultLocale &&
      sourceUpdatedAt > Date.parse(entry.sys.updatedAt),
  );
  const driftByLocale = await driftSince(
    source,
    staleEntries,
    translatableFields,
    cmaToken,
  );

  const statuses = locales.map<LocaleStatus>((locale) => {
    const entry = byLocale.get(locale);
    const slug = entry ? slugOf(entry) : null;
    const livePath = config.livePath;

    return {
      locale,
      drift: driftByLocale.get(locale) ?? [],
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

  return {
    sourceEntryId: source.sys.id,
    currentEntryId: entryId,
    currentLocale,
    contentType: config.contentType,
    statuses,
    issues: checkSource(source),
    translatableFields,
    usage,
    related,
  };
}

// How far back the version history is read. Each published version carries the
// entry's full fields, so the response is measured in hundreds of kilobytes —
// enough history to cover any translation worth updating, not the whole life of
// the post.
const SNAPSHOT_DEPTH = 40;

/**
 * What English changed since each stale translation was written, by diffing the
 * source against the version that was published when the translation ran. This
 * is what separates "the hero image was swapped" from "the body was rewritten",
 * so an editor spends a retranslation only on the fields that actually moved.
 */
async function driftSince(
  source: CmaEntry,
  stale: Array<[string, CmaEntry]>,
  fields: TranslatableField[],
  cmaToken: string,
): Promise<Map<string, string[] | null>> {
  const drift = new Map<string, string[] | null>();
  if (!stale.length) return drift;

  // Version history is only written on publish, so a source that has never been
  // published has none to read. Unreadable history means the panel can't say
  // what moved, which is a state it already renders — it isn't worth taking the
  // whole status call down for.
  const items = await cma
    .listSnapshots(source.sys.id, SNAPSHOT_DEPTH, cmaToken)
    .then((page) => page.items)
    .catch(() => []);

  for (const [locale, entry] of stale) {
    // The newest version published at or before the translation ran is what it
    // was translated from.
    const reference = items.find(
      (item) => item.sys.createdAt <= entry.sys.updatedAt,
    );
    if (!reference) {
      drift.set(locale, null);
      continue;
    }

    const changed = changedFields(reference.snapshot, source);
    // A child field's own entries live outside the parent's version history.
    for (const field of fields)
      if (
        field.kind === "children" &&
        field.updatedAt &&
        field.updatedAt > entry.sys.updatedAt &&
        !changed.includes(field.id)
      )
        changed.push(field.id);

    drift.set(locale, changed);
  }

  return drift;
}

/**
 * Locale coverage of the entries the source links to — one row per linked
 * entry, so every tag is reported separately. A translated post whose author
 * has no entry for that locale falls back to the English author, so a gap here
 * shows as an English byline (or English tag) on a translated page.
 */
async function relatedCoverage(
  source: CmaEntry,
  cmaToken: string,
): Promise<RelatedCoverage[]> {
  const coverage = await Promise.all(
    configFor(source).localizedLinks.flatMap((field) =>
      asEntryLinks(source.fields[field]?.["en-US"]).map((link) =>
        linkCoverage(field, link, cmaToken),
      ),
    ),
  );
  return coverage.filter((entry): entry is RelatedCoverage => entry !== null);
}

async function linkCoverage(
  field: string,
  link: EntryLink,
  cmaToken: string,
): Promise<RelatedCoverage | null> {
  // A link to a deleted entry stays in the field — there's no coverage to
  // report for it, but every other failure is real and worth surfacing.
  const entry = await cma.getEntry(link.sys.id, cmaToken).catch((error) => {
    if (error instanceof cma.CmaError && error.status === 404) return null;
    throw error;
  });
  if (!entry) return null;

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
  translatableFields: [],
  usage: null,
  related: [],
  notReady: message,
});
