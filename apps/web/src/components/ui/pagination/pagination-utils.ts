export type PageEntry =
  | { type: "page"; value: number }
  | { type: "ellipsis"; key: string };

export function generatePageNumbers(
  page: number,
  pageCount: number,
  siblings = 1,
): PageEntry[] {
  if (pageCount <= 2 * siblings + 5) {
    return Array.from({ length: pageCount }, (_, index) => ({
      type: "page" as const,
      value: index + 1,
    }));
  }

  const pages: PageEntry[] = [{ type: "page", value: 1 }];
  const start = Math.max(2, page - siblings);
  const end = Math.min(pageCount - 1, page + siblings);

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
