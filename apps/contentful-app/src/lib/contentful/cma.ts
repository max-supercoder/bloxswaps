import type { CmaEntry } from "./translate-blog.types";

const CMA_BASE = "https://api.contentful.com";

const cmaHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
  "Content-Type": "application/vnd.contentful.management.v1+json",
});

const cmaUrl = (path: string) => {
  const spaceId = process.env.CONTENTFUL_SPACE_ID;
  if (!spaceId) throw new Error("CONTENTFUL_SPACE_ID is not configured");
  const environment = process.env.CONTENTFUL_ENVIRONMENT || "master";
  return `${CMA_BASE}/spaces/${spaceId}/environments/${environment}${path}`;
};

async function cmaFetch<T = CmaEntry>(
  url: string,
  token: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { ...cmaHeaders(token), ...(init?.headers || {}) },
  });
  if (!res.ok)
    throw new Error(`CMA request failed: ${res.status} ${await res.text()}`);
  return res.json();
}

export const getEntry = (entryId: CmaEntry["sys"]["id"], token: string) =>
  cmaFetch<CmaEntry>(cmaUrl(`/entries/${entryId}`), token);

export const searchEntries = (query: Record<string, string>, token: string) =>
  cmaFetch<{ total: number; items: CmaEntry[] }>(
    cmaUrl(`/entries?${new URLSearchParams(query)}`),
    token,
  );

export const createEntry = (
  contentTypeId: string,
  fields: Record<string, unknown>,
  token: string,
) =>
  cmaFetch<CmaEntry>(cmaUrl("/entries"), token, {
    method: "POST",
    headers: { "X-Contentful-Content-Type": contentTypeId },
    body: JSON.stringify({ fields }),
  });

export const updateEntry = (
  entryId: CmaEntry["sys"]["id"],
  version: CmaEntry["sys"]["version"],
  fields: Record<string, unknown>,
  token: string,
) =>
  cmaFetch<CmaEntry>(cmaUrl(`/entries/${entryId}`), token, {
    method: "PUT",
    headers: { "X-Contentful-Version": String(version) },
    body: JSON.stringify({ fields }),
  });

export const publishEntry = (
  entryId: CmaEntry["sys"]["id"],
  version: CmaEntry["sys"]["version"],
  token: string,
) =>
  cmaFetch<CmaEntry>(cmaUrl(`/entries/${entryId}/published`), token, {
    method: "PUT",
    headers: { "X-Contentful-Version": String(version) },
  });
