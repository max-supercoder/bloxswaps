// `?page=abc` parses to NaN, which would render an empty grid instead of page 1.
export function parsePage(pageParam: string | string[] | undefined) {
  const parsed = Number.parseInt(String(pageParam ?? "1"), 10);
  return Number.isFinite(parsed) ? Math.max(1, parsed) : 1;
}
