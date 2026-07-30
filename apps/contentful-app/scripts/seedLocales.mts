import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

// Seeds the `locale` content type — the single source of truth for the blog
// language list. One-off per environment; entry IDs are derived from the code
// (`locale-<code>`) so re-running updates instead of duplicating. After this,
// a new language is added by creating a Locale entry in Contentful.
//
// The model is intentionally minimal: `code` (the blog `language` reference
// reads this) and `englishName` (entry title) are the load-bearing fields;
// `name`/`abbr`/`deeplCode` are editor-facing metadata.

interface SeedLocale {
  code: string;
  englishName: string;
  name: string;
  abbr: string;
  // Empty for the source language — no DeepL code means "not a translation target".
  deeplCode?: string;
}

const SEED_LOCALES: SeedLocale[] = [
  { code: "en", englishName: "English", name: "English", abbr: "EN" },
  {
    code: "pt",
    englishName: "Portuguese",
    name: "Português",
    abbr: "PT",
    deeplCode: "PT-PT",
  },
  {
    code: "fr",
    englishName: "French",
    name: "Français",
    abbr: "FR",
    deeplCode: "FR",
  },
  {
    code: "es",
    englishName: "Spanish",
    name: "Español",
    abbr: "ES",
    deeplCode: "ES",
  },
  {
    code: "de",
    englishName: "German",
    name: "Deutsch",
    abbr: "DE",
    deeplCode: "DE",
  },
  {
    code: "ar",
    englishName: "Arabic",
    name: "عربي",
    abbr: "عربي",
    deeplCode: "AR",
  },
  {
    code: "pl",
    englishName: "Polish",
    name: "Polski",
    abbr: "PL",
    deeplCode: "PL",
  },
  {
    code: "ru",
    englishName: "Russian",
    name: "Pусский",
    abbr: "RU",
    deeplCode: "RU",
  },
  {
    code: "ro",
    englishName: "Romanian",
    name: "Română",
    abbr: "RO",
    deeplCode: "RO",
  },
  {
    code: "ph",
    englishName: "Filipino",
    name: "Filipino",
    abbr: "PH",
    deeplCode: "TL",
  },
  {
    code: "my",
    englishName: "Malay",
    name: "Melayu",
    abbr: "MY",
    deeplCode: "MS",
  },
  {
    code: "it",
    englishName: "Italian",
    name: "Italiano",
    abbr: "IT",
    deeplCode: "IT",
  },
  {
    code: "id",
    englishName: "Indonesian",
    name: "Indonesia",
    abbr: "ID",
    deeplCode: "ID",
  },
  {
    code: "nl",
    englishName: "Dutch",
    name: "Nederlands",
    abbr: "NL",
    deeplCode: "NL",
  },
];

const CMA_BASE = "https://api.contentful.com";

const spaceId = process.env.CONTENTFUL_SPACE_ID;
const environment = process.env.CONTENTFUL_ENVIRONMENT || "master";
const token = process.env.CONTENTFUL_MANAGEMENT_TOKEN;

if (!spaceId) throw new Error("CONTENTFUL_SPACE_ID is not configured");
if (!token) throw new Error("CONTENTFUL_MANAGEMENT_TOKEN is not configured");

const cmaUrl = (path: string) =>
  `${CMA_BASE}/spaces/${spaceId}/environments/${environment}${path}`;

async function cma(path: string, init: RequestInit) {
  const res = await fetch(cmaUrl(path), {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/vnd.contentful.management.v1+json",
      ...(init.headers || {}),
    },
  });
  if (!res.ok)
    throw new Error(
      `CMA ${init.method} ${path} failed: ${res.status} ${await res.text()}`,
    );
  return res.json();
}

// Contentful rejects a PUT without the current version, so look first.
async function currentVersion(entryId: string) {
  const res = await fetch(cmaUrl(`/entries/${entryId}`), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 404) return null;
  if (!res.ok)
    throw new Error(`CMA GET /entries/${entryId} failed: ${res.status}`);
  return (await res.json()).sys.version as number;
}

const localized = (value: unknown) => ({ "en-US": value });

for (const locale of SEED_LOCALES) {
  const entryId = `locale-${locale.code}`;
  const version = await currentVersion(entryId);

  const fields = {
    code: localized(locale.code),
    englishName: localized(locale.englishName),
    name: localized(locale.name),
    abbr: localized(locale.abbr),
    ...(locale.deeplCode ? { deeplCode: localized(locale.deeplCode) } : {}),
  };

  const entry = await cma(`/entries/${entryId}`, {
    method: "PUT",
    headers: {
      "X-Contentful-Content-Type": "locale",
      ...(version === null ? {} : { "X-Contentful-Version": String(version) }),
    },
    body: JSON.stringify({ fields }),
  });

  await cma(`/entries/${entryId}/published`, {
    method: "PUT",
    headers: { "X-Contentful-Version": String(entry.sys.version) },
  });

  console.log(
    `${version === null ? "created" : "updated"}  ${locale.code.padEnd(3)} ${locale.englishName}`,
  );
}

console.log(`\n${SEED_LOCALES.length} locales seeded into "${environment}".`);
