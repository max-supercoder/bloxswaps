import { defaultLocale, locales } from "../constants/i18n";
import { CMS_PAGE_PATTERNS } from "../constants/pages";

export interface ResolvedCmsPage {
  /** Locale-independent path used as the Page.path key, e.g. "/mm2-values/treat". */
  path: string;
  /** Locale taken from the pasted URL, so pasting /pt/... opens the Portuguese copy. */
  locale: string;
  label: string;
  supportsFaqs: boolean;
}

/** Strips origin, query, hash, trailing slash — whatever the editor happened to copy. */
function toPathname(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";

  let pathname = trimmed;
  try {
    // Bare paths throw, which is the signal that there was no origin to strip.
    pathname = new URL(trimmed).pathname;
  } catch {
    pathname = trimmed.split(/[?#]/)[0] ?? trimmed;
  }

  if (!pathname.startsWith("/")) pathname = `/${pathname}`;
  return pathname.replace(/\/+$/, "") || "/";
}

const matches = (pattern: string, segments: string[]) => {
  const parts = pattern.split("/").filter(Boolean);
  if (parts.length !== segments.length) return false;

  return parts.every(
    (part, index) =>
      part.startsWith(":") ||
      part.toLowerCase() === segments[index]?.toLowerCase(),
  );
};

/**
 * Turns anything an editor pastes — a full URL, a locale-prefixed path, a bare path — into the
 * CMS entry it refers to. Returns null when the URL is not a page the CMS manages, so a typo is
 * reported rather than quietly creating an entry no route will ever render.
 */
export function resolveCmsPage(input: string): ResolvedCmsPage | null {
  const segments = toPathname(input).split("/").filter(Boolean);

  // A leading locale is part of the address, not the page: /pt/mm2-values and /mm2-values are
  // the same entry, stored once and translated.
  const first = segments[0];
  const locale =
    first && locales.includes(first as (typeof locales)[number])
      ? (segments.shift() as string)
      : defaultLocale;

  const pattern = CMS_PAGE_PATTERNS.find((candidate) =>
    matches(candidate.pattern, segments),
  );
  if (!pattern) return null;

  return {
    path: `/${segments.join("/")}`,
    locale,
    label: pattern.label,
    supportsFaqs: pattern.supportsFaqs,
  };
}
