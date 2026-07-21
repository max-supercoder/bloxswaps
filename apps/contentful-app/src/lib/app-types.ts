// Response shapes for the app's own routes. The translation status types come
// from @bloxswaps/contentful (re-exported here for the client bundle).
import type { TranslateResult } from "@bloxswaps/contentful";

export type {
  BlogTranslationStatus,
  LocaleStatus,
} from "@bloxswaps/contentful";

export interface TranslateResponse extends TranslateResult {
  revalidated: string[];
}

export interface RevalidateResponse {
  revalidated: string[];
}
