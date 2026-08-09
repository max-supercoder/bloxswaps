// Fold diacritics so "como" matches "Cómo" across the Latin locales.
function normalizeSearchText(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

// Computed once on the server and shipped with each suggestion so the client
// typeahead and the server-rendered grid can never disagree.
export function buildSearchHaystack(
  parts: Array<string | null | undefined>,
): string {
  return normalizeSearchText(parts.filter(Boolean).join(" "));
}

// Every token must appear, so "adopt me potion" matches "How to Get Age Up
// Potion in Adopt Me" regardless of word order — a raw substring would not.
export function matchesSearch(haystack: string, query: string): boolean {
  const tokens = normalizeSearchText(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;
  return tokens.every((token) => haystack.includes(token));
}
