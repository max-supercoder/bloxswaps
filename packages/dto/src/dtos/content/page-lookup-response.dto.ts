import type { Page } from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import { PageResponseDto } from "./page-response.dto";

/**
 * What the CMS knows about a pasted URL. A page the CMS manages but has no entry for yet is a
 * normal, expected state — the editor is about to create it — so it resolves with `page: null`
 * rather than a 404, and the admin renders the "Not added" status instead of an error.
 */
export class PageLookupResponseDto {
  /** Locale-independent path the URL resolved to, e.g. "/mm2-values/treat". */
  @Expose()
  path: Page["path"];

  /** Locale taken from the pasted URL — pasting /pt/... opens the Portuguese copy. */
  @Expose()
  locale: string;

  /** Human name of the matched route, e.g. "Value page". */
  @Expose()
  label: string;

  /** False for routes that render their own FAQ system, where CMS FAQs would duplicate it. */
  @Expose()
  supportsFaqs: boolean;

  @Expose()
  @Type(() => PageResponseDto)
  page: PageResponseDto | null;
}
