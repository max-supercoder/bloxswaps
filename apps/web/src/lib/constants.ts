// A translate request calls DeepL once per locale — 20 of them, each retried against a character
// cap — so it runs well past the client's default 10s and must not be cut off mid-run.
export const TRANSLATION_TIMEOUT_MS = 5 * 60 * 1000;

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;
export const PAGE_JUMP = 10;
export const MAX_PAGE_SIZE = 100;
export const VALUE_SHEET_PAGE_SIZE = 25;
