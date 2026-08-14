export type PageEntry =
  | { type: "page"; value: number }
  | { type: "ellipsis"; key: string };

export function parseInitialPage(raw: string | string[] | undefined) {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const n = parseInt(value ?? "1", 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

export function generatePageNumbers(
  page: number,
  pageCount: number,
): PageEntry[] {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => ({
      type: "page" as const,
      value: index + 1,
    }));
  }

  const pages: PageEntry[] = [{ type: "page", value: 1 }];
  const start = Math.max(2, page - 1);
  const end = Math.min(pageCount - 1, page + 1);

  if (start > 2) {
    pages.push({ type: "ellipsis", key: "start-ellipsis" });
  }

  for (let currentPage = start; currentPage <= end; currentPage += 1) {
    pages.push({ type: "page", value: currentPage });
  }

  if (end < pageCount - 1) {
    pages.push({ type: "ellipsis", key: "end-ellipsis" });
  }

  pages.push({ type: "page", value: pageCount });

  return pages;
}
