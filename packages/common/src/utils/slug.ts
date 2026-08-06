export const slugifyName = (name: string) =>
  name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// Shape slugifyName produces — lowercase alphanumerics joined by single hyphens
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Locale-agnostic site route stored on Page, e.g. "/mm2/value-list"
export const PAGE_PATH_PATTERN = /^\/[a-z0-9\-/]*$/;
