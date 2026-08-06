// Response shapes for the app's own routes. The translation status types come
// from the local translation copy (re-exported here for the client bundle).
import type { TranslateResult } from "./contentful/translate-blog.types";

export type {
  BlogTranslationStatus,
  DeeplUsage,
  LocaleStatus,
  PublishState,
  RelatedCoverage,
  SourceIssue,
  TranslatableField,
} from "./contentful/translate-blog.types";

export interface TranslateResponse extends TranslateResult {
  revalidated: string[];
}

export interface RevalidateResponse {
  revalidated: string[];
}

export type PublishResponse = RevalidateResponse;
