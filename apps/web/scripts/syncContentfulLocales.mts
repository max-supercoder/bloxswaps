import nextEnv from "@next/env";
import { locales } from "../data/i18n-shared.config.ts";

nextEnv.loadEnvConfig(process.cwd());

const CMA_BASE = "https://api.contentful.com";
const LOCALE_FIELD = "locale";

const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const environmentId =
  args.find((a) => a.startsWith("--env="))?.slice("--env=".length) ||
  process.env.CONTENTFUL_ENVIRONMENT ||
  "master";

const spaceId = process.env.CONTENTFUL_SPACE_ID;
const token = process.env.CONTENTFUL_MANAGEMENT_TOKEN;

if (!spaceId) throw new Error("CONTENTFUL_SPACE_ID is not configured");
if (!token) throw new Error("CONTENTFUL_MANAGEMENT_TOKEN is not configured");

const headers = {
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/vnd.contentful.management.v1+json",
};

const base = `${CMA_BASE}/spaces/${spaceId}/environments/${environmentId}`;

type Validation = { in?: string[] } & Record<string, unknown>;
type Field = {
  id: string;
  apiName?: string;
  validations?: Validation[];
} & Record<string, unknown>;
type ContentType = {
  sys: { id: string; version: number };
  name: string;
  description: string | null;
  displayField: string;
  fields: Field[];
};

async function cma<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: { ...headers, ...init?.headers },
  });
  if (!res.ok)
    throw new Error(
      `${init?.method ?? "GET"} ${path} failed: ${res.status} ${await res.text()}`,
    );
  return res.json() as Promise<T>;
}

const fieldName = (field: Field) => field.apiName ?? field.id;

const sameList = (a: string[], b: readonly string[]) =>
  a.length === b.length && a.every((value, i) => value === b[i]);

async function publishContentType(contentTypeId: string, version: number) {
  return cma<ContentType>(`/content_types/${contentTypeId}/published`, {
    method: "PUT",
    headers: { "X-Contentful-Version": String(version) },
  });
}

async function syncContentType(contentType: ContentType) {
  const field = contentType.fields.find((f) => fieldName(f) === LOCALE_FIELD);
  if (!field) return null;

  const current = field.validations?.find((v) => v.in)?.in ?? [];
  if (sameList(current, locales)) return null;

  const missing = locales.filter((l) => !current.includes(l));
  const extra = current.filter(
    (l) => !(locales as readonly string[]).includes(l),
  );
  const drift = { contentTypeId: contentType.sys.id, current, missing, extra };

  if (checkOnly) return drift;

  // Replace only the `in` validation so size/regexp rules on the field survive
  const fields = contentType.fields.map((f) =>
    f.id !== field.id
      ? f
      : {
          ...f,
          validations: [
            ...(f.validations ?? []).filter((v) => !v.in),
            { in: [...locales] },
          ],
        },
  );

  const updated = await cma<ContentType>(
    `/content_types/${contentType.sys.id}`,
    {
      method: "PUT",
      headers: { "X-Contentful-Version": String(contentType.sys.version) },
      body: JSON.stringify({
        name: contentType.name,
        description: contentType.description,
        displayField: contentType.displayField,
        fields,
      }),
    },
  );
  await publishContentType(contentType.sys.id, updated.sys.version);

  return drift;
}

const { items } = await cma<{ items: ContentType[] }>(
  "/content_types?limit=100",
);

console.log(
  `${checkOnly ? "Checking" : "Syncing"} ${locales.length} locales in "${environmentId}": ${locales.join(", ")}\n`,
);

const changed = [];
let scanned = 0;

for (const contentType of items) {
  if (!contentType.fields.some((f) => fieldName(f) === LOCALE_FIELD)) continue;
  scanned++;
  const drift = await syncContentType(contentType);
  if (!drift) {
    console.log(`  ${contentType.sys.id}: up to date`);
    continue;
  }
  changed.push(drift);
  const detail = [
    drift.missing.length ? `+${drift.missing.join(",")}` : "",
    drift.extra.length ? `-${drift.extra.join(",")}` : "",
  ]
    .filter(Boolean)
    .join(" ");
  console.log(
    `  ${contentType.sys.id}: ${checkOnly ? "DRIFT" : "updated"} (${drift.current.length} -> ${locales.length}) ${detail}`,
  );
}

if (!scanned) throw new Error(`No content type has a "${LOCALE_FIELD}" field`);

if (checkOnly && changed.length) {
  console.log(
    `\n${changed.length} content type(s) out of sync. Run "pnpm sync:locales" to fix.`,
  );
  // exitCode over exit() so pending keep-alive sockets unwind cleanly
  process.exitCode = 1;
} else {
  console.log(
    `\n${scanned} content type(s) scanned, ${changed.length} ${checkOnly ? "drifted" : "updated"}.`,
  );
}
