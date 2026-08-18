import type {
  Faq,
  FaqTranslation,
  Page,
  PageTranslation,
} from "@bloxswaps/database";
import { Expose, Type } from "class-transformer";
import type { TiptapNode } from "./tiptap-node";

/** One page's FAQ flattened to the requested locale. */
export class PublicFaqResponseDto {
  @Expose()
  id: Faq["id"];

  @Expose()
  question: FaqTranslation["question"];

  /** Tiptap document — rendered by TiptapRenderer, and flattened to text for FAQPage schema. */
  @Expose()
  answer: TiptapNode;
}

/** Page content flattened to one locale, with editorial state stripped. */
export class PublicPageResponseDto {
  @Expose()
  path: Page["path"];

  @Expose()
  locale: PageTranslation["locale"];

  @Expose()
  body: TiptapNode | null;

  @Expose()
  metaTitle: PageTranslation["metaTitle"];

  @Expose()
  metaDescription: PageTranslation["metaDescription"];

  @Expose()
  @Type(() => PublicFaqResponseDto)
  faqs: PublicFaqResponseDto[];

  /**
   * Whether the renderer should emit FAQPage structured data for `faqs`. Carried on the response
   * rather than read separately by the web app so the page and its schema can't disagree.
   */
  @Expose()
  faqSchema: boolean;
}
