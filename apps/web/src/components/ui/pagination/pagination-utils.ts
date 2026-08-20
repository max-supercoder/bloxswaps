export type PageEntry =
  | { type: "page"; value: number }
  | { type: "ellipsis"; key: string };

export function generatePageNumbers(
  page: number,
  pageCount: number,
  visiblePages = 5,
): PageEntry[] {
  if (pageCount <= visiblePages) {
    return Array.from({ length: pageCount }, (_, index) => ({
      type: "page" as const,
      value: index + 1,
    }));
  }

  const windowSize = visiblePages - 2;
  const start = Math.min(
    Math.max(2, page - Math.floor((windowSize - 1) / 2)),
    pageCount - windowSize,
  );
  const end = start + windowSize - 1;

  const pages: PageEntry[] = [{ type: "page", value: 1 }];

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
